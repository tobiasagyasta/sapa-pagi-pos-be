import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Order } from './order.entity';

@Entity({ name: 'order_items' })
export class OrderItem {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'order_id', type: 'uuid' })
  orderId!: string;

  @ManyToOne(() => Order, (order) => order.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'order_id' })
  order!: Order;

  @Column({ name: 'menu_id', type: 'uuid' })
  menuId!: string;

  @Column({ name: 'menu_name_snapshot', type: 'varchar', length: 160 })
  menuNameSnapshot!: string;

  @Column({ name: 'price_snapshot', type: 'integer' })
  priceSnapshot!: number;

  @Column({ type: 'integer' })
  quantity!: number;

  @Column({ type: 'integer' })
  subtotal!: number;

  @Column({ type: 'varchar', length: 500, nullable: true })
  notes!: string | null;
}
