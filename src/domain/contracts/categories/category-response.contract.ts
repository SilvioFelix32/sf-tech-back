import { Category } from '../../entities/categories/category.entity';

export interface ICategoryResponse {
  message: string;
  data: Category[];
  meta: {
    total: number;
    lastPage: number;
    currentPage: number;
    perPage: number;
    prev: number | null;
    next: number | null;
  };
}
