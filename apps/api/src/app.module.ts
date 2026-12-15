import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { resolve } from 'node:path';
import { HealthController } from './health.controller';
import { entities } from './database/entities';
import { AuthModule } from './modules/auth/auth.module';
import { AcceptancesModule } from './modules/acceptances/acceptances.module';
import { ShareSignModule } from './modules/share-sign/share-sign.module';
import { SupportRequestsModule } from './modules/support-requests/support-requests.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: resolve(__dirname, '../../../.env'),
    }),
    TypeOrmModule.forRoot({
      type: 'postgres',
      url: process.env.DATABASE_URL,
      entities,
      migrations: ['dist/database/migrations/*.js'],
      synchronize: false,
      autoLoadEntities: false,
    }),
    AuthModule,
    AcceptancesModule,
    ShareSignModule,
    SupportRequestsModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
