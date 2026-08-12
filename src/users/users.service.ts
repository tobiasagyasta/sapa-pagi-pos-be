import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { Repository } from 'typeorm';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { User } from './user.entity';
import { UserRole } from '../common/enums/user-role.enum';

export type UserResponse = Omit<User, 'passwordHash'>;

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
  ) {}

  async create(createUserDto: CreateUserDto) {
    await this.ensureEmailAvailable(createUserDto.email);

    const user = this.usersRepository.create({
      name: createUserDto.name,
      email: createUserDto.email,
      role: createUserDto.role ?? UserRole.CASHIER,
      passwordHash: await this.hashPassword(createUserDto.password),
    });

    const savedUser = await this.usersRepository.save(user);

    return { message: 'User created', data: this.toResponse(savedUser) };
  }

  async findAll() {
    const users = await this.usersRepository.find({
      order: { createdAt: 'DESC' },
    });
    return {
      message: 'Users retrieved',
      data: users.map((user) => this.toResponse(user)),
    };
  }

  async findOne(id: string) {
    const user = await this.findExisting(id);
    return { message: 'User retrieved', data: this.toResponse(user) };
  }

  async update(id: string, updateUserDto: UpdateUserDto) {
    const user = await this.findExisting(id);

    if (updateUserDto.email && updateUserDto.email !== user.email) {
      await this.ensureEmailAvailable(updateUserDto.email);
      user.email = updateUserDto.email;
    }

    if (updateUserDto.name !== undefined) user.name = updateUserDto.name;
    if (updateUserDto.role !== undefined) user.role = updateUserDto.role;
    if (updateUserDto.password !== undefined) {
      user.passwordHash = await this.hashPassword(updateUserDto.password);
    }

    const savedUser = await this.usersRepository.save(user);
    return { message: 'User updated', data: this.toResponse(savedUser) };
  }

  async findActiveById(id: string): Promise<User | null> {
    return this.usersRepository.findOne({ where: { id, isActive: true } });
  }

  async findByEmailWithPassword(email: string): Promise<User | null> {
    return this.usersRepository.findOne({ where: { email } });
  }

  toResponse(user: User): UserResponse {
    const response = { ...user } as UserResponse & { passwordHash?: string };
    delete response.passwordHash;
    return response;
  }

  private async findExisting(id: string): Promise<User> {
    const user = await this.usersRepository.findOneBy({ id });

    if (!user) {
      throw new NotFoundException(`User with id "${id}" was not found`);
    }

    return user;
  }

  private async ensureEmailAvailable(email: string): Promise<void> {
    const existingUser = await this.usersRepository.findOne({
      where: { email },
    });

    if (existingUser) {
      throw new ConflictException('Email is already used');
    }
  }

  private hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, Number(process.env.BCRYPT_ROUNDS ?? 10));
  }
}
