import { Product } from '../../entities/products/product.entity';

export interface IProductResponse {
  message: string;
  data: Product[];
  meta: {
    total: number;
    lastPage: number;
    currentPage: number;
    perPage: number;
    prev: number | null;
    next: number | null;
  };
}
