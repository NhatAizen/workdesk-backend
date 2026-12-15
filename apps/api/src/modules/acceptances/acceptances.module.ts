import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  Acceptance,
  AcceptanceItem,
  AuditLog,
  WorkOrder,
  WorkTask,
  WorkGroup,
} from '../../database/entities';
import { AuthModule } from '../auth/auth.module';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { AcceptanceController } from './controller/acceptance.controller';
import { AcceptanceProvider } from './provider/acceptance.provider';
import { AcceptanceService } from './service/acceptance.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Acceptance,
      AcceptanceItem,
      AuditLog,
      WorkOrder,
      WorkTask,
      WorkGroup,
    ]),
    AuthModule,
  ],
  controllers: [AcceptanceController],
  providers: [AcceptanceProvider, AcceptanceService, JwtAuthGuard, RolesGuard],
})
export class AcceptancesModule {}
