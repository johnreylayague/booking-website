export { QueryError } from '@/lib/errors';
import { QueryError } from '@/lib/errors';

export async function withErrorHandling<T>(
  operation: () => Promise<T>,
  context: string
): Promise<T> {
  try {
    return await operation();
  } catch (err) {
    console.error(`[DB] ${context} failed:`, err);
    throw new QueryError(`${context} failed`);
  }
}
