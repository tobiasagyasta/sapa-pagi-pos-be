import { DataSource, Repository } from 'typeorm';
import { OrderStatus } from '../common/enums/order-status.enum';
import { UserRole } from '../common/enums/user-role.enum';
import { Order } from './order.entity';
import { OrdersService } from './orders.service';

const cashier = {
  id: 'cashier',
  email: 'a@example.com',
  role: UserRole.CASHIER,
};

describe('OrdersService writes', () => {
  const query = jest.fn();
  it('passes only requested lines and server identifiers in one query', async () => {
    const order = { id: 'order', total: 222, items: [{ id: 'item' }] };
    query.mockResolvedValue([{ missing: false, unavailable: null, ...order }]);
    const request = {
      items: [{ menuId: 'tea', quantity: 2, price: 1 }],
      taxPercentage: 0,
      total: 2,
    };
    const result = await service.create(request, cashier);
    expect(query).toHaveBeenCalledTimes(1);
    expect(query).toHaveBeenCalledWith(expect.any(String), [
      JSON.stringify([{ menuId: 'tea', quantity: 2, position: 0 }]),
      expect.stringMatching(/^ORD-/),
      cashier.id,
    ]);
    expect(result.data).toEqual(order);
  });

  it.each([
    { missing: true, unavailable: null },
    { missing: false, unavailable: 'Tea' },
  ])('rejects invalid menu selections: %j', async (validation) => {
    query.mockResolvedValue([validation]);
    await expect(
      service.create({ items: [{ menuId: 'tea', quantity: 1 }] }, cashier),
    ).rejects.toMatchObject({ status: 400 });
  });

  const builder = {
    update: jest.fn().mockReturnThis(),
    set: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    returning: jest.fn().mockReturnThis(),
    execute: jest.fn(),
  };
  const findOne = jest.fn();
  const count = jest.fn();
  const service = new OrdersService(
    { query } as unknown as DataSource,
    {
      metadata: { columns: [] },
      createQueryBuilder: () => builder,
      findOne,
      count,
    } as unknown as Repository<Order>,
  );

  beforeEach(() => jest.clearAllMocks());

  it.each([UserRole.ADMIN, UserRole.CASHIER])(
    'counts pending orders without loading them for %s',
    async (role) => {
      count.mockResolvedValue(3);
      const result = await service.countPending({ ...cashier, role });

      expect(count).toHaveBeenCalledWith({
        where: {
          status: OrderStatus.PENDING,
          ...(role === UserRole.ADMIN ? {} : { cashierId: cashier.id }),
        },
      });
      expect(result).toEqual({
        message: 'Pending orders counted',
        data: { count: 3 },
      });
      expect(findOne).not.toHaveBeenCalled();
    },
  );

  it.each([UserRole.ADMIN, UserRole.CASHIER])(
    'updates only pending orders in one statement for %s',
    async (role) => {
      const status = OrderStatus.COMPLETED;
      builder.execute.mockResolvedValue({ raw: [{ id: 'order', status }] });
      const result = await service.updateStatus(
        'order',
        { status },
        { ...cashier, role },
      );
      expect(builder.where).toHaveBeenCalledWith({
        id: 'order',
        status: OrderStatus.PENDING,
        ...(role === UserRole.ADMIN ? {} : { cashierId: cashier.id }),
      });
      expect(result.data).toEqual({ id: 'order', status });
      expect(findOne).not.toHaveBeenCalled();
    },
  );

  it.each([
    [null, 404],
    [{ cashierId: 'other' }, 403],
    [{ cashierId: cashier.id, status: OrderStatus.COMPLETED }, 400],
  ] as const)('explains a rejected update for %j', async (order, status) => {
    builder.execute.mockResolvedValue({ raw: [] });
    findOne.mockResolvedValue(order);
    await expect(
      service.updateStatus('order', { status: OrderStatus.CANCELLED }, cashier),
    ).rejects.toMatchObject({ status });
  });
});
