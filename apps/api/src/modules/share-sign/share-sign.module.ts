import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  Acceptance,
  AcceptanceDecision,
  AcceptanceItem,
  AuditLog,
  ShareLink,
  ShareSession,
} from '../../database/entities';
import { AuthModule } from '../auth/auth.module';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { ShareSignController } from './controller/share-sign.controller';
import { ShareSignProvider } from './provider/share-sign.provider';
import { ShareSignService } from './service/share-sign.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ShareLink,
      ShareSession,
      AcceptanceDecision,
      Acceptance,
      AcceptanceItem,
      AuditLog,
    ]),
    AuthModule,
  ],
  controllers: [ShareSignController],
  providers: [ShareSignProvider, ShareSignService, JwtAuthGuard, RolesGuard],
})
export class ShareSignModule {}
