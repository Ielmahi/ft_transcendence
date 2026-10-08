/* An error answered by the API, in the shape agreed with the backend:
   { "error": { "code": "NOT_FOUND", "message": "…", "details": [...] } }.
   Screens branch on `code`, never on the English `message`, so the text shown
   to the user comes from our translation files. */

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
