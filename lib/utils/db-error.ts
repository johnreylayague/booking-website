import 'server-only';
import { QueryError } from '@/lib/errors';

/**
 * Wrap a Prisma operation, log the failure with a stable context label,
 * and rethrow as `QueryError`. Use only inside the data layer — services
 * should let the data layer throw, then translate to their own result
 * union via try/catch.
 */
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
