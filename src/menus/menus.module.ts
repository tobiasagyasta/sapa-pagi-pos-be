import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CategoriesModule } from '../categories/categories.module';
import { Menu } from './menu.entity';
import { MenuImagesService } from './menu-images.service';
import { MenusController } from './menus.controller';
import { MenusService } from './menus.service';

@Module({
  imports: [TypeOrmModule.forFeature([Menu]), CategoriesModule],
  controllers: [MenusController],
  providers: [MenusService, MenuImagesService],
  exports: [MenusService, TypeOrmModule],
})
export class MenusModule {}
