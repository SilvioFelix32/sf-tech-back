import { Module, forwardRef } from '@nestjs/common';
import { ProductController } from '../infrastructure/http/controllers/products/product.controller';
import { ProductService } from '../domain/services/products/product.service';
import { SharedServicesModule } from './shared-services.module';
import { CategoryModule } from './category.module';
import { ProductPrismaRepository } from '../infrastructure/repositories/products/product-prisma.repository';
import { PRODUCT_REPOSITORY } from '../types/domain/interfaces/products/product-repository.interface';

@Module({
  imports: [SharedServicesModule, forwardRef(() => CategoryModule)],
  providers: [
    ProductService,
    ProductPrismaRepository,
    {
      provide: PRODUCT_REPOSITORY,
      useExisting: ProductPrismaRepository,
    },
  ],
  controllers: [ProductController],
  exports: [ProductService],
})
export class ProductModule {}
