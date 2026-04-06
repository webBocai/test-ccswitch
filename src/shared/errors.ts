import type { FieldErrors } from './domain';

export type AppErrorCode =
  | 'validation_error'
  | 'profile_conflict'
  | 'profile_not_found'
  | 'secure_storage_unavailable'
  | 'secret_not_found'
  | 'switch_failed';

export class AppError extends Error {
  readonly code: AppErrorCode;
  readonly fieldErrors?: FieldErrors;

  constructor(code: AppErrorCode, message: string, fieldErrors?: FieldErrors) {
    super(message);
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}
