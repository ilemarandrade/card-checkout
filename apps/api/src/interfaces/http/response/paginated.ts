import { Pagination } from './api-response';

/** Returned by a handler to get `items` in `data` and `pagination` in `meta`. */
export class Paginated<T> {
  constructor(
    readonly items: T[],
    readonly pagination: Pagination,
  ) {}
}
