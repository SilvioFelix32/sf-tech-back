import { Module, forwardRef } from '@nestjs/common';
import { CompaniesService } from '../domain/services/companies/companies.service';
import { CategoryService } from '../domain/services/categories/category.service';
import { CategoryController } from '../infrastructure/http/controllers/categories/category.controller';
import { SharedServicesModule } from './shared-services.module';
import { ProductModule } from './product.module';
import { CategoryPrismaRepository } from '../infrastructure/repositories/categories/category-prisma.repository';
import { CATEGORY_REPOSITORY } from '../types/domain/interfaces/categories/category-repository.interface';

@Module({
  imports: [SharedServicesModule, forwardRef(() => ProductModule)],
  providers: [
    CategoryService,
    CompaniesService,
    CategoryPrismaRepository,
    {
      provide: CATEGORY_REPOSITORY,
      useExisting: CategoryPrismaRepository,
    },
  ],
  controllers: [CategoryController],
  exports: [CategoryService],
})
export class CategoryModule {}
