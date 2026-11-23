import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, ILike, Repository } from 'typeorm';
import { Attachment, AuditLog, SupportRequest, User } from '../../../database/entities';
import { ListSupportRequestsQuery } from '../dtos/query/list-support-requests.query';

@Injectable()
export class SupportRequestProvider {
  constructor(
    @InjectRepository(SupportRequest)
    private readonly supportRequestRepository: Repository<SupportRequest>,
    @InjectRepository(AuditLog)
    private readonly auditLogRepository: Repository<AuditLog>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(Attachment)
    private readonly attachmentRepository: Repository<Attachment>,
  ) {}

  async findAll(
    query: ListSupportRequestsQuery,
    requesterId?: string,
    assigneeId?: string,
  ): Promise<SupportRequest[]> {
    const where: FindOptionsWhere<SupportRequest> = { deletedFlag: false };
    if (query.status) {
      where.status = query.status;
    }
    if (requesterId) {
      where.requesterId = requesterId;
    }
    if (assigneeId) {
      where.assigneeId = assigneeId;
    }

    if (query.search) {
      const search = `%${query.search.trim()}%`;
      const searchWhere = [
        { ...where, code: ILike(search) },
        { ...where, title: ILike(search) },
        { ...where, description: ILike(search) },
      ];
      return this.supportRequestRepository.find({
        where: searchWhere,
        order: { createdDate: 'DESC' },
      });
    }

    return this.supportRequestRepository.find({
      where,
      order: { createdDate: 'DESC' },
    });
  }

  findById(id: string): Promise<SupportRequest | null> {
    return this.supportRequestRepository.findOne({ where: { id, deletedFlag: false } });
  }

  findUserById(id: string): Promise<User | null> {
    return this.userRepository.findOne({ where: { id } });
  }

  findAuditByResource(resourceId: string): Promise<AuditLog[]> {
    return this.auditLogRepository.find({
      where: { resourceId },
      order: { createdDate: 'ASC' },
    });
  }

  findAttachments(parentId: string): Promise<Attachment[]> {
    return this.attachmentRepository.find({
      where: { parentType: 'support_request', parentId, deletedFlag: false },
      order: { createdDate: 'ASC' },
    });
  }

  findAttachmentById(id: string): Promise<Attachment | null> {
    return this.attachmentRepository.findOne({ where: { id, deletedFlag: false } });
  }

  createAttachment(data: Partial<Attachment>): Attachment {
    return this.attachmentRepository.create(data);
  }

  saveAttachment(attachment: Attachment): Promise<Attachment> {
    return this.attachmentRepository.save(attachment);
  }

  async deleteAttachment(attachment: Attachment): Promise<void> {
    await this.attachmentRepository.remove(attachment);
  }

  async findLastByCode(): Promise<SupportRequest | null> {
    const requests = await this.supportRequestRepository.find({
      order: { code: 'DESC' },
      take: 1,
    });
    return requests[0] ?? null;
  }

  async nextCode(): Promise<string> {
    const result = await this.supportRequestRepository.query(
      `SELECT 'YC-' || lpad(nextval('support_request_code_seq')::text, 4, '0') AS code`,
    ) as Array<{ code: string }>;
    return result[0].code;
  }

  create(data: Partial<SupportRequest>): SupportRequest {
    return this.supportRequestRepository.create(data);
  }

  save(request: SupportRequest): Promise<SupportRequest> {
    return this.supportRequestRepository.save(request);
  }

  createAuditLog(data: Partial<AuditLog>): AuditLog {
    return this.auditLogRepository.create(data);
  }

  saveAuditLog(log: AuditLog): Promise<AuditLog> {
    return this.auditLogRepository.save(log);
  }
}
