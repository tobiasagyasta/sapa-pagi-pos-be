import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
import { Category } from './category.entity';

@Injectable()
export class CategoriesService {
  constructor(
    @InjectRepository(Category)
    private readonly categoriesRepository: Repository<Category>,
  ) {}

  async create(createCategoryDto: CreateCategoryDto) {
    await this.ensureNameAvailable(createCategoryDto.name);
    const category = await this.categoriesRepository.save(
      this.categoriesRepository.create(createCategoryDto),
    );

    return { message: 'Category created', data: category };
  }

  async findAll() {
    const categories = await this.categoriesRepository.find({
      order: { name: 'ASC' },
    });

    return { message: 'Categories retrieved', data: categories };
  }

  async findOneEntity(id: string): Promise<Category> {
    const category = await this.categoriesRepository.findOneBy({ id });

    if (!category) {
      throw new NotFoundException(`Category with id "${id}" was not found`);
    }

    return category;
  }

  async update(id: string, updateCategoryDto: UpdateCategoryDto) {
    const category = await this.findOneEntity(id);

    if (updateCategoryDto.name && updateCategoryDto.name !== category.name) {
      await this.ensureNameAvailable(updateCategoryDto.name);
      category.name = updateCategoryDto.name;
    }

    const savedCategory = await this.categoriesRepository.save(category);
    return { message: 'Category updated', data: savedCategory };
  }

  async remove(id: string) {
    const category = await this.findOneEntity(id);
    await this.categoriesRepository.remove(category);

    return { message: 'Category deleted', data: { id } };
  }

  private async ensureNameAvailable(name: string): Promise<void> {
    const category = await this.categoriesRepository.findOne({
      where: { name },
    });

    if (category) {
      throw new ConflictException('Category name is already used');
    }
  }
}
