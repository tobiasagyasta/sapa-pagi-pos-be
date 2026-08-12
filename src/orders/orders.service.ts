import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, DataSource, EntityManager, In, Repository } from 'typeorm';
import { JwtUser } from '../auth/types/jwt-user.type';
import { OrderStatus } from '../common/enums/order-status.enum';
import { UserRole } from '../common/enums/user-role.enum';
import { Menu } from '../menus/menu.entity';
import { Settings } from '../settings/settings.entity';
import { CreateOrderDto } from './dto/create-order.dto';
import { FindOrdersQueryDto } from './dto/find-orders-query.dto';
import { UpdateOrderStatusDto } from './dto/update-order-status.dto';
import { OrderItem } from './order-item.entity';
import { Order } from './order.entity';

@Injectable()
export class OrdersService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(Order)
    private readonly ordersRepository: Repository<Order>,
  ) {}

  async create(createOrderDto: CreateOrderDto, cashier: JwtUser) {
    const order = await this.dataSource.transaction(async (manager) => {
      const menuIds = [
        ...new Set(createOrderDto.items.map((item) => item.menuId)),
      ];
      const menus = await manager.getRepository(Menu).find({
        where: { id: In(menuIds) },
        withDeleted: false,
      });
      const menuById = new Map(menus.map((menu) => [menu.id, menu]));

      if (menuById.size !== menuIds.length) {
        throw new BadRequestException('One or more menu items were not found');
      }

      const unavailableMenu = menus.find((menu) => !menu.isAvailable);

      if (unavailableMenu) {
        throw new BadRequestException(
          `Menu "${unavailableMenu.name}" is not available`,
        );
      }

      const settings = await this.getSettings(manager);
      const subtotal = createOrderDto.items.reduce((sum, item) => {
        const menu = menuById.get(item.menuId)!;
        return sum + menu.price * item.quantity;
      }, 0);
      const taxPercentageSnapshot = settings.taxEnabled
        ? settings.taxPercentage
        : 0;
      const taxAmount = settings.taxEnabled
        ? Math.round((subtotal * settings.taxPercentage) / 100)
        : 0;
      const total = subtotal + taxAmount;

      const savedOrder = await manager.getRepository(Order).save(
        manager.getRepository(Order).create({
          orderNumber: this.generateOrderNumber(),
          cashierId: cashier.id,
          subtotal,
          taxAmount,
          taxPercentageSnapshot,
          total,
          status: OrderStatus.PENDING,
        }),
      );

      const orderItems = createOrderDto.items.map((item) => {
        const menu = menuById.get(item.menuId)!;
        return manager.getRepository(OrderItem).create({
          orderId: savedOrder.id,
          menuId: menu.id,
          menuNameSnapshot: menu.name,
          priceSnapshot: menu.price,
          quantity: item.quantity,
          subtotal: menu.price * item.quantity,
          notes: item.notes || null,
        });
      });

      await manager.getRepository(OrderItem).save(orderItems);

      return manager.getRepository(Order).findOneOrFail({
        where: { id: savedOrder.id },
        relations: { items: true },
      });
    });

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
    const order = await this.ordersRepository.findOne({ where: { id } });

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

    if (
      updateOrderStatusDto.status !== OrderStatus.COMPLETED &&
      updateOrderStatusDto.status !== OrderStatus.CANCELLED
    ) {
      throw new BadRequestException(
        'Order status can only be updated to completed or cancelled',
      );
    }

    order.status = updateOrderStatusDto.status;

    const savedOrder = await this.ordersRepository.save(order);
    return { message: 'Order status updated', data: savedOrder };
  }

  private async getSettings(manager: EntityManager): Promise<Settings> {
    const settingsRepository = manager.getRepository(Settings);
    const existingSettings = await settingsRepository.findOne({
      where: {},
      order: { updatedAt: 'DESC' },
    });

    if (existingSettings) {
      return existingSettings;
    }

    return settingsRepository.save(
      settingsRepository.create({ taxEnabled: true, taxPercentage: 11 }),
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
