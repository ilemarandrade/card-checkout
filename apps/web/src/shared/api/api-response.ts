export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
}

export interface ApiResponse<T> {
  status: number;
  meta: { traceId: string; pagination?: Pagination };
  code: string;
  message: string;
  data: T;
}

/** `data` of an error envelope (or null). */
export interface ApiErrorDetails {
  errors?: { field: string; message: string }[];
  transactionId?: string;
}
