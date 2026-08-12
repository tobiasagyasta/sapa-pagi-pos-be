import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Settings } from './settings.entity';
import { UpdateSettingsDto } from './dto/update-settings.dto';

@Injectable()
export class SettingsService {
  constructor(
    @InjectRepository(Settings)
    private readonly settingsRepository: Repository<Settings>,
  ) {}

  async getSettings() {
    const settings = await this.getSettingsEntity();
    return { message: 'Settings retrieved', data: settings };
  }

  async getSettingsEntity(): Promise<Settings> {
    const existingSettings = await this.settingsRepository.findOne({
      where: {},
      order: { updatedAt: 'DESC' },
    });

    if (existingSettings) {
      return existingSettings;
    }

    return this.settingsRepository.save(
      this.settingsRepository.create({ taxEnabled: true, taxPercentage: 11 }),
    );
  }

  async update(updateSettingsDto: UpdateSettingsDto) {
    const settings = await this.getSettingsEntity();

    if (updateSettingsDto.taxEnabled !== undefined) {
      settings.taxEnabled = updateSettingsDto.taxEnabled;
    }
    if (updateSettingsDto.taxPercentage !== undefined) {
      settings.taxPercentage = updateSettingsDto.taxPercentage;
    }

    const savedSettings = await this.settingsRepository.save(settings);
    return { message: 'Settings updated', data: savedSettings };
  }
}
