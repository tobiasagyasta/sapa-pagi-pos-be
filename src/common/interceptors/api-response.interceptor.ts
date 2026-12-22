import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable, map } from 'rxjs';

type ServiceResponse<T> = { message?: string; data?: T; meta?: unknown };

@Injectable()
export class ApiResponseInterceptor<T> implements NestInterceptor<
  T | ServiceResponse<T>
> {
  intercept(
    _context: ExecutionContext,
    next: CallHandler<T | ServiceResponse<T>>,
  ): Observable<{
    success: true;
    message: string;
    data: T | null;
    meta?: unknown;
  }> {
    return next.handle().pipe(
      map((value) => {
        if (
          value &&
          typeof value === 'object' &&
          ('data' in value || 'message' in value)
        ) {
          const response = value;
          return {
            success: true as const,
            message: response.message ?? 'Success',
            data: response.data ?? null,
            ...('meta' in response ? { meta: response.meta } : {}),
          };
        }

        return {
          success: true as const,
          message: 'Success',
          data: (value as T) ?? null,
        };
      }),
    );
  }
}
