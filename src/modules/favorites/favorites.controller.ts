import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/auth.decorators';
import { FavoritesQueryDto } from './dto/favorites.dto';
import { FavoritesService } from './favorites.service';

@ApiTags('Favorites')
@ApiBearerAuth()
@Controller()
export class FavoritesController {
  constructor(private readonly favoritesService: FavoritesService) {}

  @Post('tours/:id/favorite')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'U05 — Toggle thêm hoặc bỏ Tour khỏi danh sách yêu thích' })
  @ApiResponse({ status: 200, description: 'Toggle trạng thái yêu thích thành công' })
  @ApiResponse({ status: 401, description: 'Chưa đăng nhập' })
  @ApiResponse({ status: 404, description: 'Không tìm thấy Tour' })
  toggleFavorite(@CurrentUser('id') userId: number, @Param('id', ParseIntPipe) tourId: number) {
    return this.favoritesService.toggleFavorite(userId, tourId);
  }

  @Get('users/me/favorites')
  @ApiOperation({ summary: 'U05 — Xem danh sách Tour yêu thích của cá nhân có phân trang' })
  @ApiResponse({ status: 200, description: 'Danh sách Tour yêu thích kèm thông tin phân trang' })
  @ApiResponse({ status: 401, description: 'Chưa đăng nhập' })
  getMyFavorites(@CurrentUser('id') userId: number, @Query() query: FavoritesQueryDto) {
    return this.favoritesService.getMyFavorites(userId, query);
  }
}
