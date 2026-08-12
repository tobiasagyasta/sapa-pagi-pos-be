import * as bcrypt from 'bcrypt';
import { randomUUID } from 'crypto';
import { MigrationInterface, QueryRunner } from 'typeorm';
import { UserRole } from '../../common/enums/user-role.enum';

const masterAdminEmail = (
  process.env.MASTER_ADMIN_EMAIL ?? 'admin@sapapagi.test'
).toLowerCase();
const masterAdminName = process.env.MASTER_ADMIN_NAME ?? 'Master Admin';
const masterAdminPassword =
  process.env.MASTER_ADMIN_PASSWORD ?? 'ChangeMe123!';
const bcryptRounds = Number(process.env.BCRYPT_ROUNDS ?? 10);

export class SeedMasterAdmin1789710000000 implements MigrationInterface {
  name = 'SeedMasterAdmin1789710000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const passwordHash = await bcrypt.hash(masterAdminPassword, bcryptRounds);

    await queryRunner.query(
      `
        INSERT INTO users (
          id,
          name,
          email,
          password_hash,
          role,
          is_active,
          "createdAt",
          "updatedAt"
        )
        VALUES ($1, $2, $3, $4, $5, true, NOW(), NOW())
        ON CONFLICT (email) DO UPDATE
          SET
            name = EXCLUDED.name,
            password_hash = EXCLUDED.password_hash,
            role = EXCLUDED.role,
            is_active = true,
            "updatedAt" = NOW()
      `,
      [
        randomUUID(),
        masterAdminName,
        masterAdminEmail,
        passwordHash,
        UserRole.ADMIN,
      ],
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DELETE FROM users WHERE email = $1', [
      masterAdminEmail,
    ]);
  }
}
