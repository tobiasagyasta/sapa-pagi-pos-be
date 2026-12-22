import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, DataSource, Repository } from 'typeorm';
import { JwtUser } from '../auth/types/jwt-user.type';
import { OrderStatus } from '../common/enums/order-status.enum';
import { UserRole } from '../common/enums/user-role.enum';
import { CREATE_ORDER_SQL } from './create-order.sql';
import { CreateOrderDto } from './dto/create-order.dto';
import { FindOrdersQueryDto } from './dto/find-orders-query.dto';
import { UpdateOrderStatusDto } from './dto/update-order-status.dto';
import { Order } from './order.entity';

@Injectable()
export class OrdersService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(Order)
    private readonly ordersRepository: Repository<Order>,
  ) {}

  async create(createOrderDto: CreateOrderDto, cashier: JwtUser) {
    const lines = createOrderDto.items.map(
      ({ menuId, quantity, notes }, position) => ({
        menuId,
        quantity,
        notes,
        position,
      }),
    );
    const [{ missing, unavailable, ...order }] = await this.dataSource.query<
      (Order & { missing: boolean; unavailable: string | null })[]
    >(CREATE_ORDER_SQL, [
      JSON.stringify(lines),
      this.generateOrderNumber(),
      cashier.id,
    ]);
    if (missing) {
      throw new BadRequestException('One or more menu items were not found');
    }
    if (unavailable !== null) {
      throw new BadRequestException(`Menu "${unavailable}" is not available`);
    }

    return { message: 'Order created', data: order };
  }

  async findAll(user: JwtUser, query: FindOrdersQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const where: Record<string, unknown> =
      user.role === UserRole.ADMIN ? {} : { cashierId: user.id };

    if (query.createdAt) {
      const startDate = new Date(query.createdAt);
      const endDate = new Date(startDate);
      endDate.setDate(endDate.getDate() + 1);
      where.createdAt = Between(startDate, endDate);
    }

    const [orders, total] = await this.ordersRepository.findAndCount({
      where,
      select: {
        cashier: {
          id: true,
          name: true,
        },
      },
      relations: { items: true, cashier: true },
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    return {
      message: 'Orders retrieved',
      data: orders.map((order) => this.toOrderResponse(order)),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async countPending(user: JwtUser) {
    const count = await this.ordersRepository.count({
      where: {
        status: OrderStatus.PENDING,
        ...(user.role === UserRole.ADMIN ? {} : { cashierId: user.id }),
      },
    });

    return { message: 'Pending orders counted', data: { count } };
  }

  async findOne(id: string, user: JwtUser) {
    const order = await this.ordersRepository.findOne({
      where: { id },
      select: {
        cashier: {
          id: true,
          name: true,
        },
      },
      relations: { items: true, cashier: true },
    });

    if (!order) {
      throw new NotFoundException(`Order with id "${id}" was not found`);
    }

    if (user.role !== UserRole.ADMIN && order.cashierId !== user.id) {
      throw new ForbiddenException('You cannot access this order');
    }

    return { message: 'Order retrieved', data: this.toOrderResponse(order) };
  }

  async updateStatus(
    id: string,
    updateOrderStatusDto: UpdateOrderStatusDto,
    user: JwtUser,
  ) {
    const { status } = updateOrderStatusDto;
    if (status === OrderStatus.COMPLETED || status === OrderStatus.CANCELLED) {
      // RETURNING yields raw database keys; preserve the entity's API field names.
      const returning = this.ordersRepository.metadata.columns
        .map((column) => `"${column.databaseName}" AS "${column.propertyName}"`)
        .join(', ');
      const result = await this.ordersRepository
        .createQueryBuilder()
        .update(Order)
        .set({ status })
        .where({
          id,
          status: OrderStatus.PENDING,
          ...(user.role === UserRole.ADMIN ? {} : { cashierId: user.id }),
        })
        .returning(returning)
        .execute();

      const [updated] = result.raw as Order[];
      if (updated) {
        return { message: 'Order status updated', data: updated };
      }
    }

    // Only failed transitions need a lookup to distinguish 404, 403 and 400.
    const order = await this.ordersRepository.findOne({
      where: { id },
      select: { cashierId: true, status: true },
    });

    if (!order) {
      throw new NotFoundException(`Order with id "${id}" was not found`);
    }

    if (user.role !== UserRole.ADMIN && order.cashierId !== user.id) {
      throw new ForbiddenException('You cannot update this order');
    }

    if (order.status !== OrderStatus.PENDING) {
      throw new BadRequestException(
        'Hanya order status : PENDING yang bisa di update',
      );
    }

    throw new BadRequestException(
      'Order status can only be updated to completed or cancelled',
    );
  }

  private generateOrderNumber(): string {
    return `ORD-${Date.now()}-${Math.floor(Math.random() * 1000)
      .toString()
      .padStart(3, '0')}`;
  }

  private toOrderResponse(order: Order) {
    const { cashierId, ...orderResponse } = order;
    return orderResponse;
  }
}
