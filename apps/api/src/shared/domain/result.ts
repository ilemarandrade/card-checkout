export type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };

export function ok<T>(value: T): Result<T, never> {
  return { ok: true, value };
}

export function err<E>(error: E): Result<never, E> {
  return { ok: false, error };
}

export function map<T, U, E>(r: Result<T, E>, fn: (v: T) => U): Result<U, E> {
  return r.ok ? ok(fn(r.value)) : r;
}

export function mapErr<T, E, F>(r: Result<T, E>, fn: (e: E) => F): Result<T, F> {
  return r.ok ? r : err(fn(r.error));
}

export function andThen<T, U, E>(r: Result<T, E>, fn: (v: T) => Result<U, E>): Result<U, E> {
  return r.ok ? fn(r.value) : r;
}

export async function andThenAsync<T, U, E>(
  r: Result<T, E> | Promise<Result<T, E>>,
  fn: (v: T) => Result<U, E> | Promise<Result<U, E>>,
): Promise<Result<U, E>> {
  const resolved = await r;
  return resolved.ok ? fn(resolved.value) : resolved;
}

export function match<T, E, X>(r: Result<T, E>, h: { ok: (v: T) => X; err: (e: E) => X }): X {
  return r.ok ? h.ok(r.value) : h.err(r.error);
}

export function combine<T, E>(results: Result<T, E>[]): Result<T[], E> {
  const values: T[] = [];
  for (const r of results) {
    if (!r.ok) return r;
    values.push(r.value);
  }
  return ok(values);
}
