import type { Prisma } from '../../../../infrastructure/database/prisma.js';
import { Category } from '../../../../domain/entities/categories/category.entity';

export const CATEGORY_REPOSITORY = 'CATEGORY_REPOSITORY';

export interface ICategoryRepository {
  create(data: Prisma.ProductCategoryCreateInput): Promise<Category>;
  findMany(): Promise<Category[]>;
  findUnique(category_id: string): Promise<Category | null>;
  update(category_id: string, data: Prisma.ProductCategoryUpdateInput): Promise<Category>;
  delete(category_id: string): Promise<Category>;
  count(): Promise<number>;
}
