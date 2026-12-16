const REQUIRED = ['DB_HOST', 'DB_NAME', 'DB_USERNAME', 'DB_PASSWORD'] as const;

/** Resolves the database url: `DATABASE_URL` wins, otherwise it is built from `DB_*` parts. */
export function resolveDatabaseUrl(env: NodeJS.ProcessEnv): string {
  if (env.DATABASE_URL) return env.DATABASE_URL;

  const missing = REQUIRED.filter((name) => !env[name]);
  if (missing.length > 0) {
    throw new Error(`Invalid database configuration: ${missing.join(', ')}`);
  }

  const user = encodeURIComponent(env.DB_USERNAME as string);
  const password = encodeURIComponent(env.DB_PASSWORD as string);
  const port = env.DB_PORT || '5432';
  const ssl = env.DB_SSL === 'false' ? '' : '?sslmode=require';
  return `postgresql://${user}:${password}@${env.DB_HOST}:${port}/${env.DB_NAME}${ssl}`;
}
