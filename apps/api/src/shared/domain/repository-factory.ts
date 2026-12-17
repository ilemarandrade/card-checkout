/**
 * Builds a repository bound to an opaque transactional context. The context is whatever the
 * persistence adapter needs (for Prisma, the transaction client); the domain never looks inside.
 */
export type RepositoryFactory<T> = (context: unknown) => T;
