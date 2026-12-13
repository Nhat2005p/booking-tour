import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Patch,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import * as fs from 'fs';
import { diskStorage } from 'multer';
import * as path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { CurrentUser } from '../../common/decorators/auth.decorators';
import { ErrorResponseDto } from '../../common/dto/error-response.dto';
import { ChangePasswordDto, UpdateProfileDto } from './dto/users.dto';
import { UsersService } from './users.service';

const ALLOWED_IMAGE_MIMES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_AVATAR_BYTES = 5 * 1024 * 1024; // 5MB

const avatarMulterOptions = {
  storage: diskStorage({
    destination: (_req, _file, cb) => {
      const uploadDir = path.join(process.cwd(), 'public', 'uploads', 'avatars');
      fs.mkdirSync(uploadDir, { recursive: true });
      cb(null, uploadDir);
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
      cb(null, `${uuidv4()}${ext}`);
    },
  }),
  limits: { fileSize: MAX_AVATAR_BYTES },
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

@ApiTags('Users')
@ApiBearerAuth()
@ApiUnauthorizedResponse({
  description: 'Chưa đăng nhập hoặc JWT đã bị thu hồi',
  type: ErrorResponseDto,
})
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  @ApiOperation({ summary: 'U03 — Xem thông tin hồ sơ cá nhân' })
  @ApiOkResponse({ description: 'Thông tin hồ sơ người dùng hiện tại kèm avatarUrl' })
  getMyProfile(@CurrentUser('id') userId: number) {
    return this.usersService.getMyProfile(userId);
  }

  @Patch('me')
  @ApiOperation({ summary: 'U03 — Cập nhật thông tin hồ sơ cá nhân' })
  @ApiOkResponse({ description: 'Cập nhật hồ sơ thành công' })
  @ApiBadRequestResponse({ description: 'Dữ liệu đầu vào không hợp lệ', type: ErrorResponseDto })
  updateMyProfile(@CurrentUser('id') userId: number, @Body() dto: UpdateProfileDto) {
    return this.usersService.updateMyProfile(userId, dto);
  }

  @Patch('me/password')
  @ApiOperation({ summary: 'U04 — Đổi mật khẩu (bắt buộc xác minh mật khẩu hiện tại)' })
  @ApiOkResponse({
    description: 'Đổi mật khẩu thành công',
    schema: { example: { message: 'Password updated successfully' } },
  })
  @ApiBadRequestResponse({
    description: 'Mật khẩu hiện tại không đúng hoặc mật khẩu mới không hợp lệ',
    type: ErrorResponseDto,
  })
  changeMyPassword(@CurrentUser('id') userId: number, @Body() dto: ChangePasswordDto) {
    return this.usersService.changeMyPassword(userId, dto);
  }

  @Post('me/avatar')
  @ApiOperation({ summary: 'U13 — Tải lên ảnh đại diện (jpg/png/webp <= 5MB)' })
  @ApiCreatedResponse({ description: 'Tải lên ảnh đại diện thành công' })
  @ApiBadRequestResponse({
    description: 'File sai định dạng hoặc vượt quá 5MB',
    type: ErrorResponseDto,
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: { file: { type: 'string', format: 'binary' } },
      required: ['file'],
    },
  })
  @UseInterceptors(FileInterceptor('file', avatarMulterOptions))
  uploadAvatar(@CurrentUser('id') userId: number, @UploadedFile() file: Express.Multer.File) {
    return this.usersService.uploadAvatar(userId, file);
  }
}
