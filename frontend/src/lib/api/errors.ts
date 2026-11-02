export type ErrorDetail = {
  field: string;
  code: string;
  message: string;
  params?: Record<string, number | string>;
};

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: ErrorDetail[];

  constructor(status: number, code: string, message = code, details: ErrorDetail[] = []) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404;
}

export function renamed(
  error: unknown,
  codes: Record<string, string>,
  detail: (d: ErrorDetail) => ErrorDetail = (d) => d,
): unknown {
  if (!(error instanceof ApiError)) return error;
  return new ApiError(error.status, codes[error.code] ?? error.code, error.message, error.details.map(detail));
}
