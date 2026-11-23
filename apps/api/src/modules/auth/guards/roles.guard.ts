import { CanActivate, ExecutionContext, Injectable, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { AuthenticatedUser, UserRole } from '../auth.types';
import { AuthErrorMessage } from '../constants/enums/auth-error-message.enum';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { CAN_VIEW_FINANCE_KEY } from '../decorators/can-view-finance.decorator';
import { canViewFinance } from '../auth.types';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const requiresFinancePermission = this.reflector.getAllAndOverride<boolean>(
      CAN_VIEW_FINANCE_KEY,
      [context.getHandler(), context.getClass()],
    );
    const request = context.switchToHttp().getRequest<{ user?: AuthenticatedUser }>();
    if (requiresFinancePermission && (!request.user || !canViewFinance(request.user))) {
      throw new ForbiddenException(AuthErrorMessage.INSUFFICIENT_PERMISSION);
    }

    const requiredRoles = this.reflector.getAllAndOverride<UserRole[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredRoles?.length) {
      return true;
    }
    if (request.user && requiredRoles.includes(request.user.role)) {
      return true;
    }

    throw new ForbiddenException(AuthErrorMessage.INSUFFICIENT_PERMISSION);
  }
}
