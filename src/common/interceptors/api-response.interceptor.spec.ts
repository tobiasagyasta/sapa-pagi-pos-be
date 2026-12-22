import { of, lastValueFrom } from 'rxjs';
import { ApiResponseInterceptor } from './api-response.interceptor';

describe('ApiResponseInterceptor', () => {
  it('preserves pagination metadata', async () => {
    const interceptor = new ApiResponseInterceptor();
    const meta = { page: 1, limit: 5, total: 12, totalPages: 3 };
    const response = await lastValueFrom(
      interceptor.intercept(
        {} as never,
        { handle: () => of({ message: 'Menus retrieved', data: [], meta }) },
      ),
    );

    expect(response).toEqual({
      success: true,
      message: 'Menus retrieved',
      data: [],
      meta,
    });
  });
});
