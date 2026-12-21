import 'dotenv/config';
import * as bcrypt from 'bcrypt';
import { DataSource } from 'typeorm';
import dataSource from '../src/database/data-source';
import { UserRole } from '../src/common/enums/user-role.enum';
import { User } from '../src/users/user.entity';

const masterAdmin = {
  name: process.env.MASTER_ADMIN_NAME ?? 'Master Admin',
  email: process.env.MASTER_ADMIN_EMAIL?.trim().toLowerCase(),
  password: process.env.MASTER_ADMIN_PASSWORD,
};

async function seedMasterAdmin(appDataSource: DataSource): Promise<void> {
  if (!masterAdmin.email || !masterAdmin.password) {
    throw new Error('MASTER_ADMIN_EMAIL and MASTER_ADMIN_PASSWORD are required');
  }
  const usersRepository = appDataSource.getRepository(User);
  const passwordHash = await bcrypt.hash(
    masterAdmin.password,
    Number(process.env.BCRYPT_ROUNDS ?? 10),
  );

  const existingUser = await usersRepository.findOne({
    where: { email: masterAdmin.email },
  });

  if (existingUser) {
    await usersRepository.update(existingUser.id, {
      name: masterAdmin.name,
      passwordHash,
      role: UserRole.ADMIN,
      isActive: true,
    });
    return;
  }

  await usersRepository.save(
    usersRepository.create({
      name: masterAdmin.name,
      email: masterAdmin.email,
      passwordHash,
      role: UserRole.ADMIN,
      isActive: true,
    }),
  );
}

async function bootstrap(): Promise<void> {
  if (!masterAdmin.email || !masterAdmin.password) {
    throw new Error('MASTER_ADMIN_EMAIL and MASTER_ADMIN_PASSWORD are required');
  }
  await dataSource.initialize();

  try {
    await seedMasterAdmin(dataSource);
    console.log(`Master admin seeded: ${masterAdmin.email}`);
  } finally {
    await dataSource.destroy();
  }
}

bootstrap().catch((error) => {
  console.error('Failed to seed master admin');
  console.error(error);
  process.exit(1);
});
