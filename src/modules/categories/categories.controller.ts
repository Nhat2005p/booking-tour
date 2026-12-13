import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/decorators/auth.decorators';
import { CategoriesService } from './categories.service';

@ApiTags('Categories')
@Controller('categories')
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'G03 — Danh sách danh mục Tour công khai kèm số lượng tour' })
  @ApiOkResponse({
    description: 'Danh sách danh mục kèm tourCount',
    schema: {
      example: [
        {
          id: 1,
          name: 'Tour Biển Đảo',
          slug: 'tour-bien-dao',
          description: 'Khám phá các bãi biển đẹp nhất Việt Nam.',
          tourCount: 3,
        },
      ],
    },
  })
  findAll() {
    return this.categoriesService.findAllWithTourCount();
  }
}
