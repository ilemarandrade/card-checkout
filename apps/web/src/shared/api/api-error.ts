export interface FieldError {
  field: string;
  message: string;
}

export interface SerializedApiError {
  status: number;
  message: string;
  code: string;
  traceId: string | null;
  errors: FieldError[];
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly code: string,
    readonly traceId: string | null,
    readonly errors: FieldError[] = [],
    /** `data.transactionId` of the envelope, when the API sends one (never serialized into Redux). */
    readonly transactionId: string | null = null,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  /** Plain object safe to keep in Redux. */
  toSerializable(): SerializedApiError {
    return {
      status: this.status,
      message: this.message,
      code: this.code,
      traceId: this.traceId,
      errors: this.errors,
    };
  }
}
