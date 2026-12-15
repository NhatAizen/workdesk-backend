import type { PaginatedResponseInterface } from '../../../common/interfaces/paginated-response.interface';
import type {
  SupportRequestCategory,
  SupportRequestPriority,
  SupportRequestStatus,
} from '../../../database/entities/support-request.entity';

export interface SupportRequestResponseInterface {
  id: string;
  code: string;
  title: string;
  description: string | null;
  category: SupportRequestCategory;
  priority: SupportRequestPriority;
  status: SupportRequestStatus;
  requesterId: string;
  departmentId: string | null;
  assigneeId: string | null;
  closedAt: Date | null;
  resolutionNote: string | null;
  resolvedAt: Date | null;
  closeReason: string | null;
  createdAt: Date;
  modifiedAt: Date | null;
}

export interface CreateSupportRequestInterface {
  title: string;
  description?: string | null;
  category?: SupportRequestCategory;
  priority?: SupportRequestPriority;
  departmentId?: string | null;
}

export interface UpdateSupportRequestInterface {
  title?: string;
  description?: string | null;
  category?: SupportRequestCategory;
  priority?: SupportRequestPriority;
  status?: SupportRequestStatus;
  departmentId?: string | null;
}

export interface AssignSupportRequestInterface {
  assigneeId: string | null;
}

export interface CloseSupportRequestInterface {
  closeReason?: string | null;
}

export interface ResolveSupportRequestInterface {
  resolutionNote: string;
}

export interface RejectSupportRequestInterface {
  reason: string;
}

export interface ListSupportRequestsQueryInterface {
  page: number;
  limit: number;
  status?: SupportRequestStatus;
  priority?: SupportRequestPriority;
  category?: SupportRequestCategory;
  requesterId?: string;
  assigneeId?: string;
  departmentId?: string;
  search?: string;
}

export type PaginatedSupportRequestsInterface = PaginatedResponseInterface<SupportRequestResponseInterface>;
