import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Attachment, AuditLog, SupportRequest, User } from '../../database/entities';
import { AuthModule } from '../auth/auth.module';
import { SupportRequestController } from './controller/support-request.controller';
import { SupportRequestProvider } from './provider/support-request.provider';
import { SupportRequestService } from './service/support-request.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([SupportRequest, AuditLog, Attachment, User]),
    AuthModule,
  ],
  controllers: [SupportRequestController],
  providers: [SupportRequestProvider, SupportRequestService],
})
export class SupportRequestsModule {}
