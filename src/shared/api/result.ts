import { ApiError } from './api-error';

interface PostgrestLike<T> {
  data: T | null;
  error: { code?: string; message: string } | null;
}

/**
 * The data of a Supabase call, or an ApiError. Database rules raise their code as the message
 * (SQLSTATE P0001); a refused row (RLS, 42501) is `forbidden`; anything else is transport.
 */
export function unwrap<T>({ data, error }: PostgrestLike<T>): T {
  if (error) {
    if (error.code === 'P0001') throw new ApiError(error.message);
    if (error.code === '42501') throw new ApiError('forbidden');
    throw new ApiError('network');
  }
  return data as T;
}

/** For writes that return nothing. */
export function check(result: { error: { code?: string; message: string } | null }): void {
  unwrap({ data: null, error: result.error });
}
