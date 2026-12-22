import 'reflect-metadata';
import { config } from 'dotenv';
import { resolve } from 'node:path';
import { DataSource } from 'typeorm';
import { entities } from './entities';
import { InitialSchema1740000000000 } from './migrations/1740000000000-InitialSchema';
import { AddAuthFieldsToUsers1740001000000 } from './migrations/1740001000000-AddAuthFieldsToUsers';
import { AddUserFinancePermission1740004000000 } from './migrations/1740004000000-AddUserFinancePermission';
import { AddAcceptanceFields1740005000000 } from './migrations/1740005000000-AddAcceptanceFields';
import { AddShareLinkScope1740006000000 } from './migrations/1740006000000-AddShareLinkScope';
import { RemoveLegacyIntakeArtifacts1740007000000 } from './migrations/1740007000000-RemoveLegacyIntakeArtifacts';
import { CreateSupportRequestsTable1740008000000 } from './migrations/1740008000000-CreateSupportRequestsTable';
import { AddSupportRequestResolution1740009000000 } from './migrations/1740009000000-AddSupportRequestResolution';
import { AlignAcceptanceSchema1740010000000 } from './migrations/1740010000000-AlignAcceptanceSchema';
import { SetAcceptanceDraftStatus1740011000000 } from './migrations/1740011000000-SetAcceptanceDraftStatus';

config({ path: resolve(__dirname, '../../../../.env') });

export default new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL,
  entities,
  migrations: [
    InitialSchema1740000000000,
    AddAuthFieldsToUsers1740001000000,
    AddUserFinancePermission1740004000000,
    AddAcceptanceFields1740005000000,
    AddShareLinkScope1740006000000,
    RemoveLegacyIntakeArtifacts1740007000000,
    CreateSupportRequestsTable1740008000000,
    AddSupportRequestResolution1740009000000,
    AlignAcceptanceSchema1740010000000,
    SetAcceptanceDraftStatus1740011000000,
  ],
  synchronize: false,
});
