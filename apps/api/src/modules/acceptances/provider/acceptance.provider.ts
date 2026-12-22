import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import {
  Acceptance,
  AcceptanceItem,
  AuditLog,
  WorkGroup,
  WorkOrder,
  WorkTask,
} from '../../../database/entities';
import { ListAcceptancesQuery } from '../dtos/query/list-acceptances.query';

@Injectable()
export class AcceptanceProvider {
  constructor(
    @InjectRepository(Acceptance)
    private readonly acceptanceRepository: Repository<Acceptance>,
    @InjectRepository(AcceptanceItem)
    private readonly itemRepository: Repository<AcceptanceItem>,
    @InjectRepository(WorkOrder)
    private readonly workOrderRepository: Repository<WorkOrder>,
    @InjectRepository(WorkTask)
    private readonly taskRepository: Repository<WorkTask>,
    @InjectRepository(WorkGroup)
    private readonly workGroupRepository: Repository<WorkGroup>,
    @InjectRepository(AuditLog)
    private readonly auditRepository: Repository<AuditLog>,
  ) {}

  findWorkOrder(id: string): Promise<WorkOrder | null> {
    return this.workOrderRepository.findOne({ where: { id, deletedFlag: false } });
  }

  findTasks(ids: string[]): Promise<WorkTask[]> {
    return this.taskRepository.find({
      where: { id: In(ids), deletedFlag: false },
      order: { sortOrder: 'ASC' },
    });
  }

  async findTasksForWorkOrder(ids: string[], workOrderId: string): Promise<WorkTask[]> {
    const groups = await this.workGroupRepository.find({
      where: { workOrderId, deletedFlag: false },
      select: ['id'],
    });
    if (!groups.length) {
      return [];
    }
    return this.taskRepository.find({
      where: {
        id: In(ids),
        workGroupId: In(groups.map((group) => group.id)),
        deletedFlag: false,
      },
      order: { sortOrder: 'ASC' },
    });
  }

  findAcceptance(id: string): Promise<Acceptance | null> {
    return this.acceptanceRepository.findOne({ where: { id, deletedFlag: false } });
  }

  findAcceptanceByWorkOrder(workOrderId: string): Promise<Acceptance[]> {
    return this.acceptanceRepository.find({
      where: { workOrderId, deletedFlag: false },
      order: { version: 'DESC' },
    });
  }

  async findAll(filter: ListAcceptancesQuery): Promise<{ acceptances: Acceptance[]; total: number }> {
    const query = this.acceptanceRepository
      .createQueryBuilder('acceptance')
      .where('acceptance.deletedFlag = :deletedFlag', { deletedFlag: false });
    if (filter.workOrderId) {
      query.andWhere('acceptance.workOrderId = :workOrderId', { workOrderId: filter.workOrderId });
    }
    if (filter.status) {
      query.andWhere('acceptance.status = :status', { status: filter.status });
    }
    if (filter.search?.trim()) {
      const escapedSearch = filter.search.trim().replace(/[\\%_]/g, (character) => `\\${character}`);
      query.andWhere("(acceptance.code ILIKE :search ESCAPE '\\' OR acceptance.title ILIKE :search ESCAPE '\\')", {
        search: `%${escapedSearch}%`,
      });
    }
    const [acceptances, total] = await query
      .orderBy('acceptance.createdDate', 'DESC')
      .addOrderBy('acceptance.version', 'DESC')
      .skip((filter.page - 1) * filter.limit)
      .take(filter.limit)
      .getManyAndCount();
    return { acceptances, total };
  }

  findItems(acceptanceId: string): Promise<AcceptanceItem[]> {
    return this.itemRepository.find({
      where: { acceptanceId, deletedFlag: false },
      order: { createdDate: 'ASC' },
    });
  }

  findItemsByAcceptanceIds(acceptanceIds: string[]): Promise<AcceptanceItem[]> {
    if (!acceptanceIds.length) {
      return Promise.resolve([]);
    }
    return this.itemRepository.find({
      where: { acceptanceId: In(acceptanceIds), deletedFlag: false },
      order: { createdDate: 'ASC' },
    });
  }

  saveItem(item: AcceptanceItem): Promise<AcceptanceItem> {
    return this.itemRepository.save(item);
  }

  async findLatestVersion(workOrderId: string): Promise<number> {
    const result = await this.acceptanceRepository
      .createQueryBuilder('acceptance')
      .select('MAX(acceptance.version)', 'version')
      .where('acceptance.workOrderId = :workOrderId', { workOrderId })
      .getRawOne<{ version: string | null }>();
    return Number(result?.version ?? 0);
  }

  createAcceptance(data: Partial<Acceptance>): Acceptance {
    return this.acceptanceRepository.create(data);
  }

  saveAcceptance(acceptance: Acceptance): Promise<Acceptance> {
    return this.acceptanceRepository.save(acceptance);
  }

  createItem(data: Partial<AcceptanceItem>): AcceptanceItem {
    return this.itemRepository.create(data);
  }

  saveItems(items: AcceptanceItem[]): Promise<AcceptanceItem[]> {
    return this.itemRepository.save(items);
  }

  async replaceItems(acceptanceId: string, items: AcceptanceItem[], actorId: string): Promise<void> {
    const now = new Date();
    await this.itemRepository.manager.transaction(async (manager) => {
      const itemRepository = manager.getRepository(AcceptanceItem);
      await itemRepository.update(
        { acceptanceId, deletedFlag: false },
        { deletedFlag: true, modifiedBy: actorId, modifiedDate: now },
      );
      await itemRepository.save(items);
    });
  }

  async softDeleteItems(acceptanceId: string, actorId: string, modifiedDate: Date): Promise<void> {
    await this.itemRepository.update(
      { acceptanceId, deletedFlag: false },
      { deletedFlag: true, modifiedBy: actorId, modifiedDate },
    );
  }

  createAudit(data: Partial<AuditLog>): AuditLog {
    return this.auditRepository.create(data);
  }

  saveAudit(log: AuditLog): Promise<AuditLog> {
    return this.auditRepository.save(log);
  }

  async nextCode(): Promise<string> {
    const result = await this.acceptanceRepository.query(
      `SELECT 'BBNT-' || lpad(nextval('acceptance_code_seq')::text, 4, '0') AS code`,
    ) as Array<{ code: string }>;
    return result[0].code;
  }
}
