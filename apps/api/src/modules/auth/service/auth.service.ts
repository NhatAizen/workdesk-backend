import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { compare, hash } from "bcryptjs";
import { AuthErrorMessage } from "../constants/enums/auth-error-message.enum";
import { UserRole } from "../constants/enums/user-role.enum";
import { RegisterRequestDto } from "../dtos/request/register.dto";
import { LoginRequestDto } from "../dtos/request/login.dto";
import { GetProfileResponseDto } from "../dtos/response/get-profile.dto";
import { LoginResponseDto } from "../dtos/response/login.dto";
import { AuthenticatedUser, AccessTokenPayload } from "../auth.types";
import { AuthProvider } from "../provider/auth.provider";

@Injectable()
export class AuthService {
  constructor(
    private readonly authProvider: AuthProvider,
    private readonly jwtService: JwtService,
  ) {}

  async register(request: RegisterRequestDto): Promise<LoginResponseDto> {
    const email = request.email.trim().toLowerCase();
    const existing = await this.authProvider.findByEmail(email);
    if (existing) {
      throw new ConflictException(AuthErrorMessage.EMAIL_ALREADY_REGISTERED);
    }

    const user = this.authProvider.create({
      name: request.name.trim(),
      email,
      passwordHash: await hash(request.password, 12),
      role: UserRole.REQUESTER,
      status: "active",
      createdBy: "self-registration",
      createdDate: new Date(),
      modifiedBy: null,
      modifiedDate: null,
      deletedFlag: false,
      departmentId: null,
      canViewFinance: false,
    });

    return this.issueToken(await this.authProvider.save(user));
  }

  async login(request: LoginRequestDto): Promise<LoginResponseDto> {
    const email = request.email.trim().toLowerCase();
    const user = await this.authProvider.findByEmail(email);
    if (!user?.passwordHash || user.status !== "active" || user.deletedFlag) {
      throw new UnauthorizedException(AuthErrorMessage.INVALID_CREDENTIALS);
    }

    if (!(await compare(request.password, user.passwordHash))) {
      throw new UnauthorizedException(AuthErrorMessage.INVALID_CREDENTIALS);
    }

    return this.issueToken(user);
  }

  async getProfile(userId: string): Promise<GetProfileResponseDto> {
    const user = await this.authProvider.findById(userId);
    if (!user) {
      throw new NotFoundException(AuthErrorMessage.USER_NOT_FOUND);
    }
    if (user.deletedFlag || user.status !== "active") {
      throw new UnauthorizedException(AuthErrorMessage.INVALID_CREDENTIALS);
    }

    return this.toProfile(user);
  }

  private issueToken(user: {
    id: string;
    email: string;
    name: string;
    role: string;
    departmentId?: string | null;
    canViewFinance?: boolean;
  }): LoginResponseDto {
    const role = user.role as UserRole;
    const payload: AccessTokenPayload = {
      sub: user.id,
      email: user.email,
      name: user.name,
      role,
      departmentId: user.departmentId ?? null,
      canViewFinance: user.canViewFinance ?? false,
    };

    return {
      accessToken: this.jwtService.sign(payload),
      user: this.toProfile({ ...user, role }),
    };
  }

  private toProfile(user: {
    id: string;
    name: string;
    email: string;
    role: UserRole | string;
    departmentId?: string | null;
    canViewFinance?: boolean;
  }): GetProfileResponseDto {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role as UserRole,
      departmentId: user.departmentId ?? null,
      canViewFinance: user.canViewFinance ?? false,
    };
  }
}
