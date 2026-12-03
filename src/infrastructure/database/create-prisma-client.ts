import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../generated/prisma/client.js';
import { buildPgPoolConfig } from './pg-pool.js';

export function createPrismaClient(): PrismaClient {
  return new PrismaClient({ adapter: new PrismaPg(buildPgPoolConfig()) });
}