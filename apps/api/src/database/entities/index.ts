export { BaseEntity } from './base.entity';
export { User } from './user.entity';
export {
  SupportRequest,
  SupportRequestCategory,
  SupportRequestPriority,
  SupportRequestStatus,
} from './support-request.entity';
export { WorkOrder } from './work-order.entity';
export { WorkGroup } from './work-group.entity';
export { WorkTask } from './work-task.entity';
export { Acceptance } from './acceptance.entity';
export { AcceptanceItem } from './acceptance-item.entity';
export { ShareLink } from './share-link.entity';
export { ShareSession } from './share-session.entity';
export { AcceptanceDecision } from './acceptance-decision.entity';
export { Attachment } from './attachment.entity';
export { AuditLog } from './audit-log.entity';

import { Acceptance } from './acceptance.entity';
import { AcceptanceDecision } from './acceptance-decision.entity';
import { AcceptanceItem } from './acceptance-item.entity';
import { Attachment } from './attachment.entity';
import { AuditLog } from './audit-log.entity';
import { ShareLink } from './share-link.entity';
import { ShareSession } from './share-session.entity';
import { SupportRequest } from './support-request.entity';
import { User } from './user.entity';
import { WorkGroup } from './work-group.entity';
import { WorkOrder } from './work-order.entity';
import { WorkTask } from './work-task.entity';

export const entities = [
  User,
  SupportRequest,
  WorkOrder,
  WorkGroup,
  WorkTask,
  Acceptance,
  AcceptanceItem,
  ShareLink,
  ShareSession,
  AcceptanceDecision,
  Attachment,
  AuditLog,
];
