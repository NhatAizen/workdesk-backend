import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, SelectQueryBuilder } from 'typeorm';
import { AuditLog, SupportRequest, User } from '../../../database/entities';
import { ListSupportRequestsQuery } from '../dto/query/list-support-requests.query';

@Injectable()
export class SupportRequestProvider {
  constructor(
    @InjectRepository(SupportRequest)
    private readonly supportRequestRepository: Repository<SupportRequest>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(AuditLog)
    private readonly auditRepository: Repository<AuditLog>,
  ) {}

  create(data: Partial<SupportRequest>): SupportRequest {
    return this.supportRequestRepository.create(data);
  }

  save(request: SupportRequest): Promise<SupportRequest> {
    return this.supportRequestRepository.save(request);
  }

  async findAll(
    filter: ListSupportRequestsQuery,
    requesterId?: string,
    assigneeId?: string,
  ): Promise<{ requests: SupportRequest[]; total: number }> {
    const query = this.createActiveQuery();
    if (requesterId) query.andWhere('request.requesterId = :requesterId', { requesterId });
    if (assigneeId) query.andWhere('request.assigneeId = :assigneeId', { assigneeId });
    if (filter.status) query.andWhere('request.status = :status', { status: filter.status });
    if (filter.priority) query.andWhere('request.priority = :priority', { priority: filter.priority });
    if (filter.category) query.andWhere('request.category = :category', { category: filter.category });
    if (filter.search?.trim()) {
      const escapedSearch = filter.search.trim().replace(/[\\%_]/g, (character) => `\\${character}`);
      query.andWhere("(request.code ILIKE :search ESCAPE '\\' OR request.title ILIKE :search ESCAPE '\\')", {
        search: `%${escapedSearch}%`,
      });
    }

    const [requests, total] = await query
      .orderBy('request.createdDate', 'DESC')
      .skip((filter.page - 1) * filter.limit)
      .take(filter.limit)
      .getManyAndCount();
    return { requests, total };
  }

  findById(id: string): Promise<SupportRequest | null> {
    return this.createActiveQuery()
      .andWhere('request.id = :id', { id })
      .getOne();
  }

  findUserById(id: string): Promise<User | null> {
    return this.userRepository.findOne({ where: { id, deletedFlag: false } });
  }

  createAudit(data: Partial<AuditLog>): AuditLog {
    return this.auditRepository.create(data);
  }

  saveAudit(log: AuditLog): Promise<AuditLog> {
    return this.auditRepository.save(log);
  }

  private createActiveQuery(): SelectQueryBuilder<SupportRequest> {
    return this.supportRequestRepository
      .createQueryBuilder('request')
      .where('request.deletedFlag = :deletedFlag', { deletedFlag: false });
  }
}
