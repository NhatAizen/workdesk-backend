import type { PaginatedResponseInterface } from '../../../common/interfaces/paginated-response.interface';
import type { AcceptanceStatus } from '../constants/acceptance-status.enum';

export interface AcceptanceItemInterface {
  id: string;
  sourceTaskId: string;
  functionName: string;
  description: string;
  sourceTaskSnapshot: Record<string, unknown>;
}

export interface AcceptanceResponseInterface {
  id: string;
  code: string;
  workOrderId: string;
  version: number;
  status: AcceptanceStatus | string;
  title: string;
  acceptanceDate: string | null;
  acceptanceNumber: string | null;
  partyA: string;
  partyB: string;
  conclusion: string;
  opinion: string | null;
  signedAt: Date | null;
  contentHash: string | null;
  issuedAt: Date | null;
  issuedBy: string | null;
  createdAt: Date;
  modifiedAt: Date | null;
  items: AcceptanceItemInterface[];
}

export interface CreateAcceptanceFromTasksInterface {
  workOrderId: string;
  taskIds: string[];
  title?: string;
  partyA?: string;
  partyB?: string;
  acceptanceDate?: string;
  acceptanceNumber?: string;
  conclusion?: string;
  opinion?: string;
}

export interface UpdateAcceptanceItemInterface {
  sourceTaskId: string;
  functionName?: string;
  description?: string;
}

export interface UpdateAcceptanceInterface {
  items?: UpdateAcceptanceItemInterface[];
  title?: string;
  acceptanceDate?: string;
  acceptanceNumber?: string;
  partyA?: string;
  partyB?: string;
  conclusion?: string;
  opinion?: string;
}

export interface ListAcceptancesQueryInterface {
  page: number;
  limit: number;
  workOrderId?: string;
  status?: AcceptanceStatus;
  search?: string;
}

export type PaginatedAcceptancesInterface = PaginatedResponseInterface<AcceptanceResponseInterface>;
