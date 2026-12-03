import { Pool, type PoolConfig } from 'pg';
import { parse } from 'pg-connection-string';
import { getEnvVariable } from '../../shared/config/env.js';

function connectionRequiresTls(
  parsed: ReturnType<typeof parse>,
): boolean {
  if (process.env.DATABASE_SSL === 'true') {
    return true;
  }
  if (process.env.DATABASE_SSL === 'false') {
    return false;
  }
  if (
    parsed.sslmode &&
    parsed.sslmode !== 'disable' &&
    parsed.sslmode !== 'allow'
  ) {
    return true;
  }
  return Boolean(parsed.ssl);
}

function resolvePgSsl(parsed: ReturnType<typeof parse>): PoolConfig['ssl'] {
  if (!connectionRequiresTls(parsed)) {
    return undefined;
  }

  return {
    rejectUnauthorized:
      process.env.DATABASE_SSL_REJECT_UNAUTHORIZED === 'true',
  };
}

export function buildPgPoolConfig(): PoolConfig {
  const connectionString = getEnvVariable('DATABASE_URL');
  const parsed = parse(connectionString);

  const poolConfig: PoolConfig = {
    host: parsed.host ?? undefined,
    port: parsed.port ? Number(parsed.port) : undefined,
    user: parsed.user,
    password: parsed.password,
    database: parsed.database ?? undefined,
    ssl: resolvePgSsl(parsed),
  };

  if (parsed.connection_limit) {
    const max = Number(parsed.connection_limit);
    if (Number.isFinite(max) && max > 0) {
      poolConfig.max = max;
    }
  }

  if (parsed.pool_timeout) {
    const timeoutMs = Number(parsed.pool_timeout) * 1000;
    if (Number.isFinite(timeoutMs) && timeoutMs > 0) {
      poolConfig.connectionTimeoutMillis = timeoutMs;
    }
  }

  return poolConfig;
}

export function createPgPool(): Pool {
  return new Pool(buildPgPoolConfig());
}