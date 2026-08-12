import {
  Column,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity({ name: 'settings' })
export class Settings {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tax_enabled', type: 'boolean', default: true })
  taxEnabled!: boolean;

  @Column({ name: 'tax_percentage', type: 'integer', default: 11 })
  taxPercentage!: number;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt!: Date;
}
