import { UserRole } from '../../common/enums/user-role.enum';

export type JwtUser = {
  id: string;
  email: string;
  role: UserRole;
};
