import type { Prisma } from '../../../../infrastructure/database/prisma.js';
import { Product } from '../../../../domain/entities/products/product.entity';

export const PRODUCT_REPOSITORY = 'PRODUCT_REPOSITORY';

export interface IProductRepository {
  create(data: Prisma.ProductCreateInput): Promise<Product>;
  findMany(): Promise<Product[]>;
  searchByTitle(query: string): Promise<Product[]>;
  findUnique(product_id: string): Promise<Product | null>;
  update(product_id: string, data: Prisma.ProductUpdateInput): Promise<Product>;
  delete(product_id: string): Promise<Product>;
  count(): Promise<number>;
  categoryExists(category_id: string): Promise<boolean>;
}
