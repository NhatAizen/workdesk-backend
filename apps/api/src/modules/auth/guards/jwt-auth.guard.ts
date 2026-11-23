import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { AccessTokenPayload, AuthenticatedUser } from '../auth.types';
import { AuthErrorMessage } from '../constants/enums/auth-error-message.enum';
import { UserRole } from '../constants/enums/user-role.enum';
import { AuthProvider } from '../provider/auth.provider';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly authProvider: AuthProvider,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request & { user?: AuthenticatedUser }>();
    const authorization = request.headers.authorization;
    const token = authorization?.startsWith('Bearer ')
      ? authorization.slice('Bearer '.length)
      : undefined;

    if (!token) {
      throw new UnauthorizedException(AuthErrorMessage.BEARER_TOKEN_REQUIRED);
    }

    try {
      const payload = this.jwtService.verify<AccessTokenPayload>(token);
      if (!payload.sub || !payload.email || !Object.values(UserRole).includes(payload.role)) {
        throw new UnauthorizedException(AuthErrorMessage.INVALID_ACCESS_TOKEN);
      }

      const user = await this.authProvider.findById(payload.sub);
      if (!user || user.deletedFlag || user.status !== 'active') {
        throw new UnauthorizedException(AuthErrorMessage.INVALID_ACCESS_TOKEN);
      }
      if (!Object.values(UserRole).includes(user.role as UserRole)) {
        throw new UnauthorizedException(AuthErrorMessage.INVALID_ACCESS_TOKEN);
      }

      request.user = {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role as UserRole,
        departmentId: user.departmentId,
        canViewFinance: user.canViewFinance,
      };
      return true;
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }
      throw new UnauthorizedException(AuthErrorMessage.INVALID_ACCESS_TOKEN);
    }
  }
}
