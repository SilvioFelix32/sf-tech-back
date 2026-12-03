export enum StockLevel {
  OutOfStock = 'OutOfStock',
  Low = 'Low',
  Medium = 'Medium',
  High = 'High',
}

export enum Gender {
  Male = 'Male',
  Female = 'Female',
  Other = 'Other',
}

export class PrismaClient {
  $connect = jest.fn(async () => undefined);
  $disconnect = jest.fn(async () => undefined);
}

export const Prisma = {
  ProductCreateInput: {},
  ProductUpdateInput: {},
  ProductCategoryCreateInput: {},
  ProductCategoryUpdateInput: {},
  CompanyCreateInput: {},
  CompanyUpdateInput: {},
};

export type Product = Record<string, unknown>;
export type ProductCategory = Record<string, unknown>;
export type Company = Record<string, unknown>;
