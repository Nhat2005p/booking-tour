import {
  BadRequestException,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Post,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import * as fs from 'fs';
import { diskStorage } from 'multer';
import * as path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { UserRole } from '../../common/constants/enums';
import { Roles } from '../../common/decorators/auth.decorators';
import { ErrorResponseDto } from '../../common/dto/error-response.dto';
import { UploadsService } from './uploads.service';

const ALLOWED_IMAGE_MIMES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_TOUR_IMAGE_BYTES = 5 * 1024 * 1024; // 5MB
const MAX_FILES_PER_UPLOAD = 10;

const tourImagesMulterOptions = {
  storage: diskStorage({
    destination: (_req, _file, cb) => {
      const uploadDir = path.join(process.cwd(), 'public', 'uploads', 'tours');
      fs.mkdirSync(uploadDir, { recursive: true });
      cb(null, uploadDir);
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
      cb(null, `${uuidv4()}${ext}`);
    },
  }),
  limits: { fileSize: MAX_TOUR_IMAGE_BYTES },
  fileFilter: (
    _req: unknown,
    file: Express.Multer.File,
    cb: (error: Error | null, acceptFile: boolean) => void,
  ) => {
    if (!ALLOWED_IMAGE_MIMES.includes(file.mimetype)) {
      return cb(
        new BadRequestException({
          errorCode: 'INVALID_UPLOAD_FILE',
          message: 'Only jpg, png, webp images up to 5MB are allowed',
        }),
        false,
      );
    }
    cb(null, true);
  },
};

@ApiTags('Uploads')
@ApiBearerAuth()
@ApiUnauthorizedResponse({
  description: 'Chưa đăng nhập hoặc JWT không hợp lệ',
  type: ErrorResponseDto,
})
@ApiForbiddenResponse({
  description: 'Chỉ Quản trị viên (ADMIN) được phép truy cập',
  type: ErrorResponseDto,
})
@Roles(UserRole.ADMIN)
@Controller('admin/tours/:tourId/images')
export class AdminTourImagesController {
  constructor(private readonly uploadsService: UploadsService) {}

  @Get()
  @ApiOperation({ summary: 'N01 — Danh sách album ảnh của Tour' })
  @ApiParam({ name: 'tourId', example: 1, description: 'ID Tour' })
  @ApiOkResponse({ description: 'Danh sách bản ghi ảnh đa hình (attachments) của Tour' })
  @ApiNotFoundResponse({ description: 'Không tìm thấy Tour', type: ErrorResponseDto })
  listImages(@Param('tourId', ParseIntPipe) tourId: number) {
    return this.uploadsService.listTourImages(tourId);
  }

  @Post()
  @ApiOperation({
    summary: 'N01 — Upload album nhiều ảnh Tour (jpg/png/webp <= 5MB, tối đa 10 ảnh/lần)',
  })
  @ApiParam({ name: 'tourId', example: 1, description: 'ID Tour' })
  @ApiCreatedResponse({ description: 'Upload thành công và trả về danh sách ảnh vừa lưu' })
  @ApiBadRequestResponse({
    description: 'File sai định dạng hoặc vượt quá 5MB',
    type: ErrorResponseDto,
  })
  @ApiNotFoundResponse({ description: 'Không tìm thấy Tour', type: ErrorResponseDto })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        files: {
          type: 'array',
          items: {
            type: 'string',
            format: 'binary',
          },
        },
      },
      required: ['files'],
    },
  })
  @UseInterceptors(FilesInterceptor('files', MAX_FILES_PER_UPLOAD, tourImagesMulterOptions))
  uploadImages(
    @Param('tourId', ParseIntPipe) tourId: number,
    @UploadedFiles() files: Express.Multer.File[],
  ) {
    return this.uploadsService.uploadTourImages(tourId, files);
  }

  @Delete(':attachmentId')
  @ApiOperation({ summary: 'N01 — Xóa ảnh Tour (đồng bộ cả DB và file trên đĩa)' })
  @ApiParam({ name: 'tourId', example: 1, description: 'ID Tour' })
  @ApiParam({
    name: 'attachmentId',
    example: '550e8400-e29b-41d4-a716-446655440000',
    description: 'UUID của bản ghi ảnh trong bảng attachments',
  })
  @ApiOkResponse({
    description: 'Xóa ảnh thành công trên cả DB và file đĩa',
    schema: {
      example: { deleted: true, id: '550e8400-e29b-41d4-a716-446655440000', tourId: 1 },
    },
  })
  @ApiNotFoundResponse({ description: 'Không tìm thấy ảnh thuộc Tour này', type: ErrorResponseDto })
  deleteImage(
    @Param('tourId', ParseIntPipe) tourId: number,
    @Param('attachmentId', ParseUUIDPipe) attachmentId: string,
  ) {
    return this.uploadsService.deleteTourImage(tourId, attachmentId);
  }
}
