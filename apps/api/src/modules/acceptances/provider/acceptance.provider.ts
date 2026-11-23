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
    const result = await this.acceptanceRepository.findOne({
      where: { workOrderId, deletedFlag: false },
      order: { version: 'DESC' },
    });
    return result?.version ?? 0;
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

  async replaceItems(acceptanceId: string, items: AcceptanceItem[]): Promise<void> {
    await this.itemRepository.update(
      { acceptanceId, deletedFlag: false },
      { deletedFlag: true },
    );
    await this.itemRepository.save(items);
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
