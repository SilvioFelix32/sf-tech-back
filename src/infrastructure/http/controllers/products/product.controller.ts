import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CreateProductDto } from '../../../../application/dtos/products/create-product.dto';
import { UpdateProductDto } from '../../../../application/dtos/products/update-product.dto';
import { Product } from '../../../../domain/entities/products/product.entity';
import { ProductService } from '../../../../domain/services/products/product.service';
import type { IQueryPaginate } from '../../../../shared/paginator/i-query-paginate';
import { IsPublic } from 'src/infrastructure/security/auth/decorators/is-public.decorator';
import type { IHeaders } from '../../../types/IHeaders';

@Controller('products')
export class ProductController {
  constructor(private readonly productService: ProductService) {}

  @Post()
  create(@Headers() header: IHeaders, @Body() dto: CreateProductDto) {
    return this.productService.create(header.category_id, dto);
  }

  @Get()
  @IsPublic()
  async findAll(@Query() query: IQueryPaginate) {
    return this.productService.findAll(query);
  }

  @Get()
  @IsPublic()
  async search(@Query('query') query: string): Promise<Product[]> {
    return this.productService.search(query);
  }

  @Get(':id')
  @IsPublic()
  findOne(@Param('id') product_id: string) {
    return this.productService.findOne(product_id);
  }

  @Patch(':id')
  @IsPublic()
  update(@Param('id') product_id: string, @Body() dto: UpdateProductDto) {
    return this.productService.update(product_id, dto);
  }

  @Delete(':id')
  remove(@Param('id') product_id: string) {
    return this.productService.remove(product_id);
  }
}
