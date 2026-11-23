import { UserRole } from './constants/enums/user-role.enum';

export { UserRole };

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  departmentId: string | null;
  canViewFinance: boolean;
}

export interface AccessTokenPayload {
  sub: string;
  email: string;
  name: string;
  role: UserRole;
  departmentId: string | null;
  canViewFinance: boolean;
}

export const canViewFinance = (user: AuthenticatedUser): boolean => user.canViewFinance;
