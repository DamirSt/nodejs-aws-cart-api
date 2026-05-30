import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Product } from '../models';
import { CartEntity } from './cart.entity';

@Entity('cart_items')
export class CartItemEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'cart_id', type: 'integer' })
  cart_id: number;

  @ManyToOne(() => CartEntity, (cart) => cart.items, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'cart_id' })
  cart: CartEntity;

  @Column({ name: 'product_id', type: 'varchar' })
  product_id: string;

  @Column({ type: 'integer' })
  count: number;

  @Column({ name: 'product_snapshot', type: 'jsonb', nullable: true })
  product_snapshot?: Product;
}
