import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, Repository } from 'typeorm';
import { CategoriesService } from '../categories/categories.service';
import { CreateMenuDto } from './dto/create-menu.dto';
import { FindMenusQueryDto } from './dto/find-menus-query.dto';
import { UpdateMenuDto } from './dto/update-menu.dto';
import { Menu } from './menu.entity';
import { MenuImagesService } from './menu-images.service';

@Injectable()
export class MenusService {
  constructor(
    @InjectRepository(Menu)
    private readonly menusRepository: Repository<Menu>,
    private readonly categoriesService: CategoriesService,
    private readonly menuImagesService: MenuImagesService,
  ) {}

  private async withImageUrl(menu: Menu): Promise<Menu> {
    return {
      ...menu,
      imageUrl: await this.menuImagesService.signedImageUrl(menu.imageUrl),
    };
  }

  async create(createMenuDto: CreateMenuDto) {
    await this.categoriesService.findOneEntity(createMenuDto.categoryId);
    const menu = await this.menusRepository.save(
      this.menusRepository.create({
        ...createMenuDto,
        description: createMenuDto.description ?? null,
        imageUrl: createMenuDto.imageUrl ?? null,
        isAvailable: createMenuDto.isAvailable ?? true,
      }),
    );

    return { message: 'Menu created', data: await this.withImageUrl(menu) };
  }

  async findAll(query: FindMenusQueryDto) {
    const page = query.page ?? 1;
    const limit = 5;
    const search = query.search?.trim();
    const namePattern = search?.replace(/[\\%_]/g, '\\$&');
    const [menus, total] = await this.menusRepository.findAndCount({
      ...(query.categoryId || search
        ? {
            where: {
              ...(query.categoryId ? { categoryId: query.categoryId } : {}),
              ...(namePattern ? { name: ILike(`%${namePattern}%`) } : {}),
            },
          }
        : {}),
      order: { name: 'ASC', id: 'ASC' },
      skip: (page - 1) * limit,
      take: limit,
    });
    return {
      message: 'Menus retrieved',
      data: await Promise.all(menus.map((menu) => this.withImageUrl(menu))),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(id: string) {
    const menu = await this.findOneEntity(id);
    return { message: 'Menu retrieved', data: await this.withImageUrl(menu) };
  }

  async findOneEntity(id: string): Promise<Menu> {
    const menu = await this.menusRepository.findOne({ where: { id } });

    if (!menu) {
      throw new NotFoundException(`Menu with id "${id}" was not found`);
    }

    return menu;
  }

  async update(id: string, updateMenuDto: UpdateMenuDto) {
    const menu = await this.findOneEntity(id);

    if (updateMenuDto.categoryId) {
      await this.categoriesService.findOneEntity(updateMenuDto.categoryId);
      menu.categoryId = updateMenuDto.categoryId;
    }

    if (updateMenuDto.name !== undefined) menu.name = updateMenuDto.name;
    if (updateMenuDto.description !== undefined) {
      menu.description = updateMenuDto.description ?? null;
    }
    if (updateMenuDto.price !== undefined) menu.price = updateMenuDto.price;
    if (updateMenuDto.imageUrl !== undefined) {
      menu.imageUrl = updateMenuDto.imageUrl ?? null;
    }
    if (updateMenuDto.isAvailable !== undefined) {
      menu.isAvailable = updateMenuDto.isAvailable;
    }

    const savedMenu = await this.menusRepository.save(menu);
    return {
      message: 'Menu updated',
      data: await this.withImageUrl(savedMenu),
    };
  }

  async uploadImage(id: string, file: { buffer: Buffer; mimetype: string }) {
    const menu = await this.findOneEntity(id);
    menu.imageUrl = await this.menuImagesService.upload(file);
    const savedMenu = await this.menusRepository.save(menu);
    return {
      message: 'Menu image uploaded',
      data: await this.withImageUrl(savedMenu),
    };
  }

  async remove(id: string) {
    const menu = await this.findOneEntity(id);
    await this.menusRepository.softRemove(menu);

    return { message: 'Menu deleted', data: { id } };
  }
}
