import { ILike, Repository } from 'typeorm';
import { CategoriesService } from '../categories/categories.service';
import { MenuImagesService } from './menu-images.service';
import { Menu } from './menu.entity';
import { MenusService } from './menus.service';

describe('MenusService.findAll', () => {
  const findAndCount = jest.fn();
  const signedImageUrl = jest.fn((url: string | null) => Promise.resolve(url));
  const service = new MenusService(
    { findAndCount } as unknown as Repository<Menu>,
    {} as CategoriesService,
    { signedImageUrl } as unknown as MenuImagesService,
  );

  beforeEach(() => jest.clearAllMocks());

  it.each([
    [{}, 0],
    [{ page: 3 }, 10],
    [{ page: 2, categoryId: 'd88d55fc-0c2f-48da-9c18-6732a6378db6' }, 5],
    [{ search: 'coffee' }, 0],
    [
      {
        page: 2,
        categoryId: 'd88d55fc-0c2f-48da-9c18-6732a6378db6',
        search: ' Latte ',
      },
      5,
    ],
    [{ search: '  ' }, 0],
    [{ search: '50%_off' }, 0],
  ])('fetches five menus for page query %j', async (query, skip) => {
    const menus = [{ id: 'one', imageUrl: 'menu-images/one.jpg' }];
    findAndCount.mockResolvedValue([menus, 12]);

    const response = await service.findAll(query);

    expect(findAndCount).toHaveBeenCalledWith({
      ...('categoryId' in query || ('search' in query && query.search?.trim())
        ? {
            where: {
              ...('categoryId' in query
                ? { categoryId: query.categoryId }
                : {}),
              ...('search' in query && query.search?.trim()
                ? {
                    name: ILike(
                      `%${query.search.trim().replace(/[\\%_]/g, '\\$&')}%`,
                    ),
                  }
                : {}),
            },
          }
        : {}),
      order: { name: 'ASC', id: 'ASC' },
      skip,
      take: 5,
    });
    expect(signedImageUrl).toHaveBeenCalledTimes(1);
    expect(response.data).toEqual(menus);
    expect(response.meta).toEqual({
      page: query.page ?? 1,
      limit: 5,
      total: 12,
      totalPages: 3,
    });
  });
});
