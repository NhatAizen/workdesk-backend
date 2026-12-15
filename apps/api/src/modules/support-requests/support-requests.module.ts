import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditLog, SupportRequest, User } from '../../database/entities';
import { AuthModule } from '../auth/auth.module';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { SupportRequestController } from './controller/support-request.controller';
import { SupportRequestProvider } from './provider/support-request.provider';
import { SupportRequestService } from './service/support-request.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([SupportRequest, User, AuditLog]),
    AuthModule,
  ],
  controllers: [SupportRequestController],
  providers: [SupportRequestProvider, SupportRequestService, JwtAuthGuard, RolesGuard],
})
export class SupportRequestsModule {}
