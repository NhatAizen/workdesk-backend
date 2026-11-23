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
  providers: [ShareSignProvider, ShareSignService],
})
export class ShareSignModule {}
