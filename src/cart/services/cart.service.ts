import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Cart, CartStatuses } from '../models';
import { PutCartPayload } from 'src/order/type';
import { CartEntity, CartItemEntity } from '../entities';

@Injectable()
export class CartService {
  constructor(
    @InjectRepository(CartEntity)
    private readonly cartRepository: Repository<CartEntity>,
    @InjectRepository(CartItemEntity)
    private readonly cartItemRepository: Repository<CartItemEntity>,
  ) {}

  private toCart(cartEntity: CartEntity): Cart {
    return {
      id: cartEntity.id,
      user_id: cartEntity.user_id,
      status: cartEntity.status,
      created_at: cartEntity.created_at?.getTime() ?? Date.now(),
      updated_at: cartEntity.updated_at?.getTime() ?? Date.now(),
      items: (cartEntity.items ?? []).map((item) => ({
        product:
          item.product_snapshot ?? {
            id: item.product_id,
            title: '',
            description: '',
            price: 0,
          },
        count: item.count,
      })),
    };
  }

  private async findOpenCartEntity(userId: string): Promise<CartEntity | null> {
    return this.cartRepository.findOne({
      where: {
        user_id: userId,
        status: CartStatuses.OPEN,
      },
      relations: {
        items: true,
      },
    });
  }

  async findByUserId(userId: string): Promise<Cart | undefined> {
    const cart = await this.findOpenCartEntity(userId);
    return cart ? this.toCart(cart) : undefined;
  }

  async createByUserId(user_id: string): Promise<Cart> {
    const createdCart = await this.cartRepository.save(
      this.cartRepository.create({
        user_id,
        status: CartStatuses.OPEN,
      }),
    );

    const cart = await this.cartRepository.findOne({
      where: {
        id: createdCart.id,
      },
      relations: {
        items: true,
      },
    });

    if (!cart) {
      throw new Error('Cart was not created.');
    }

    return this.toCart(cart);
  }

  async findOrCreateByUserId(userId: string): Promise<Cart> {
    const userCart = await this.findByUserId(userId);

    if (userCart) {
      return userCart;
    }

    return this.createByUserId(userId);
  }

  async updateByUserId(userId: string, payload: PutCartPayload): Promise<Cart> {
    const userCart = await this.findOrCreateByUserId(userId);

    const existingItem = await this.cartItemRepository.findOne({
      where: {
        cart_id: userCart.id,
        product_id: payload.product.id,
      },
    });

    if (existingItem && payload.count === 0) {
      await this.cartItemRepository.delete({
        id: existingItem.id,
      });
    }

    if (existingItem && payload.count > 0) {
      existingItem.count = payload.count;
      existingItem.product_snapshot = payload.product;
      await this.cartItemRepository.save(existingItem);
    }

    if (!existingItem && payload.count > 0) {
      await this.cartItemRepository.save(
        this.cartItemRepository.create({
          cart_id: userCart.id,
          product_id: payload.product.id,
          count: payload.count,
          product_snapshot: payload.product,
        }),
      );
    }

    const updatedCart = await this.findByUserId(userId);
    if (!updatedCart) {
      throw new Error('Cart does not exist.');
    }

    return updatedCart;
  }

  async removeByUserId(userId: string): Promise<void> {
    await this.cartRepository.delete({
      user_id: userId,
      status: CartStatuses.OPEN,
    });
  }

  async markAsOrdered(cartId: number): Promise<void> {
    await this.cartRepository.update(
      {
        id: cartId,
      },
      {
        status: CartStatuses.ORDERED,
      },
    );
  }
}
