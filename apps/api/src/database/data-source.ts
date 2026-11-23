import 'reflect-metadata';
import { config } from 'dotenv';
import { resolve } from 'node:path';
import { DataSource } from 'typeorm';
import { entities } from './entities';
import { InitialSchema1740000000000 } from './migrations/1740000000000-InitialSchema';
import { AddAuthFieldsToUsers1740001000000 } from './migrations/1740001000000-AddAuthFieldsToUsers';
import { AddSupportRequestCategory1740002000000 } from './migrations/1740002000000-AddSupportRequestCategory';
import { AddSupportRequestOperations1740003000000 } from './migrations/1740003000000-AddSupportRequestOperations';
import { AddUserFinancePermission1740004000000 } from './migrations/1740004000000-AddUserFinancePermission';
import { AddAcceptanceFields1740005000000 } from './migrations/1740005000000-AddAcceptanceFields';
import { AddShareLinkScope1740006000000 } from './migrations/1740006000000-AddShareLinkScope';

config({ path: resolve(__dirname, '../../../../.env') });

export default new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL,
  entities,
  migrations: [
    InitialSchema1740000000000,
    AddAuthFieldsToUsers1740001000000,
    AddSupportRequestCategory1740002000000,
    AddSupportRequestOperations1740003000000,
    AddUserFinancePermission1740004000000,
    AddAcceptanceFields1740005000000,
    AddShareLinkScope1740006000000,
  ],
  synchronize: false,
});
