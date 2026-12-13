import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { UserRole } from '../../common/constants/enums';
import { Roles } from '../../common/decorators/auth.decorators';
import { ErrorResponseDto } from '../../common/dto/error-response.dto';
import { CategoriesService } from './categories.service';
import { CreateCategoryDto, UpdateCategoryDto } from './dto/category.dto';

@ApiTags('Admin - Categories')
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
@Controller('admin/categories')
export class AdminCategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Get()
  @ApiOperation({ summary: 'A03 — Danh sách danh mục Tour (Admin)' })
  @ApiOkResponse({ description: 'Danh sách toàn bộ danh mục kèm tourCount' })
  findAll() {
    return this.categoriesService.findAllWithTourCount();
  }

  @Get(':id')
  @ApiOperation({ summary: 'A03 — Chi tiết danh mục Tour theo ID' })
  @ApiParam({ name: 'id', example: 1, description: 'ID danh mục' })
  @ApiOkResponse({ description: 'Chi tiết danh mục' })
  @ApiNotFoundResponse({ description: 'Không tìm thấy danh mục', type: ErrorResponseDto })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.categoriesService.findOne(id);
  }

  @Post()
  @ApiOperation({ summary: 'A03 — Tạo mới danh mục Tour' })
  @ApiCreatedResponse({ description: 'Tạo danh mục thành công' })
  @ApiBadRequestResponse({ description: 'Dữ liệu đầu vào không hợp lệ', type: ErrorResponseDto })
  @ApiConflictResponse({ description: 'Tên hoặc slug danh mục đã tồn tại', type: ErrorResponseDto })
  create(@Body() dto: CreateCategoryDto) {
    return this.categoriesService.create(dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'A03 — Cập nhật danh mục Tour' })
  @ApiParam({ name: 'id', example: 1, description: 'ID danh mục' })
  @ApiOkResponse({ description: 'Cập nhật danh mục thành công' })
  @ApiNotFoundResponse({ description: 'Không tìm thấy danh mục', type: ErrorResponseDto })
  @ApiConflictResponse({ description: 'Tên hoặc slug danh mục đã tồn tại', type: ErrorResponseDto })
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateCategoryDto) {
    return this.categoriesService.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'A03 — Xóa danh mục Tour (QT7: chặn xóa khi còn tour)' })
  @ApiParam({ name: 'id', example: 4, description: 'ID danh mục cần xóa' })
  @ApiOkResponse({
    description: 'Xóa danh mục thành công',
    schema: { example: { deleted: true, id: 4 } },
  })
  @ApiNotFoundResponse({ description: 'Không tìm thấy danh mục', type: ErrorResponseDto })
  @ApiConflictResponse({
    description: 'QT7 — Không thể xóa danh mục vì vẫn còn tour thuộc danh mục này',
    type: ErrorResponseDto,
  })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.categoriesService.remove(id);
  }
}
