import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import PDFDocument = require('pdfkit');
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { AuthenticatedUser } from '../../auth/auth.types';
import { UserRole } from '../../auth/constants/enums/user-role.enum';
import {
  Acceptance,
  AcceptanceItem,
  AuditLog,
  WorkGroup,
  WorkOrder,
  WorkTask,
} from '../../../database/entities';
import { AcceptanceStatus } from '../constants/acceptance-status.enum';
import { AcceptanceEvent } from '../constants/acceptance-event.enum';
import { ListAcceptancesQuery } from '../dtos/query/list-acceptances.query';
import type { PaginatedAcceptancesInterface } from '../interfaces/acceptance.interface';
import { AcceptanceProvider } from '../provider/acceptance.provider';
import { takeTextSliceThatFits } from '../utils/pdf-pagination';
import { CreateAcceptanceFromTasksDto } from '../dtos/request/create-acceptance-from-tasks.dto';
import { UpdateAcceptanceDto } from '../dtos/request/update-acceptance.dto';
import {
  AcceptanceResponseDto,
  AcceptanceItemResponseDto,
} from '../dtos/response/acceptance-response.dto';

@Injectable()
export class AcceptanceService {
  constructor(
    private readonly provider: AcceptanceProvider,
    private readonly dataSource: DataSource,
  ) {}

  async createFromTasks(
    dto: CreateAcceptanceFromTasksDto,
    actor: AuthenticatedUser,
  ): Promise<AcceptanceResponseDto> {
    this.ensureCoordinator(actor);
    return this.dataSource.transaction(async (manager) => {
      if (new Set(dto.taskIds).size !== dto.taskIds.length) {
        throw new BadRequestException('Không được chọn trùng task trong biên bản.');
      }
      const workOrderRepository = manager.getRepository(WorkOrder);
      const groupRepository = manager.getRepository(WorkGroup);
      const taskRepository = manager.getRepository(WorkTask);
      const acceptanceRepository = manager.getRepository(Acceptance);
      const itemRepository = manager.getRepository(AcceptanceItem);

      const workOrder = await workOrderRepository.findOne({
        where: { id: dto.workOrderId, deletedFlag: false },
        lock: { mode: 'pessimistic_write' },
      });
      if (!workOrder) {
        throw new NotFoundException('Không tìm thấy phiếu công việc.');
      }

      const groups = await groupRepository.find({
        where: { workOrderId: dto.workOrderId, deletedFlag: false },
        select: ['id'],
      });
      const tasks = groups.length
        ? await taskRepository.find({
            where: {
              id: In(dto.taskIds),
              workGroupId: In(groups.map((group) => group.id)),
              deletedFlag: false,
            },
            order: { sortOrder: 'ASC' },
          })
        : [];
      if (tasks.length !== dto.taskIds.length) {
        throw new BadRequestException('Có task không tồn tại hoặc đã bị xóa.');
      }
      if (tasks.some((task) => !this.isCompletedTask(task.status))) {
        throw new BadRequestException('Chỉ được tạo nghiệm thu từ task đã hoàn thành.');
      }

      const versionRow = await acceptanceRepository
        .createQueryBuilder('acceptance')
        .select('MAX(acceptance.version)', 'version')
        .where('acceptance.workOrderId = :workOrderId', { workOrderId: dto.workOrderId })
        .getRawOne<{ version: string | null }>();
      const version = Number(versionRow?.version ?? 0) + 1;
      const [{ code }] = await manager.query(
        `SELECT 'BBNT-' || lpad(nextval('acceptance_code_seq')::text, 4, '0') AS code`,
      ) as Array<{ code: string }>;
      const now = new Date();
      const acceptance = acceptanceRepository.create({
        code,
        workOrderId: dto.workOrderId,
        version,
        status: AcceptanceStatus.DRAFT,
        title: dto.title?.trim() || 'Biên bản nghiệm thu công việc hoàn thành',
        acceptanceDate: dto.acceptanceDate ?? null,
        acceptanceNumber: dto.acceptanceNumber?.trim() || null,
        partyA: dto.partyA?.trim() || '',
        partyB: dto.partyB?.trim() || '',
        conclusion: dto.conclusion?.trim() || AcceptanceStatus.PENDING_CONFIRMATION,
        opinion: dto.opinion?.trim() || null,
        signedAt: null,
        contentHash: null,
        issuedAt: null,
        issuedBy: null,
        createdBy: actor.id,
        createdDate: now,
        modifiedBy: null,
        modifiedDate: null,
        deletedFlag: false,
      });
      const saved = await acceptanceRepository.save(acceptance);
      const items = tasks.map((task) =>
        this.createSnapshotItem(task, saved.id, actor.id, itemRepository),
      );
      const savedItems = await itemRepository.save(items);
      await this.audit(manager, saved, actor, AcceptanceEvent.CREATED, {
        workOrderId: dto.workOrderId,
        taskIds: dto.taskIds,
        version,
      });
      return this.toResponse(saved, savedItems);
    });
  }

  async findAll(
    filter: ListAcceptancesQuery,
    actor: AuthenticatedUser,
  ): Promise<PaginatedAcceptancesInterface> {
    this.ensureInternalRead(actor);
    const { acceptances, total } = await this.provider.findAll(filter);
    const ids = acceptances.map((acceptance) => acceptance.id);
    const allItems = await this.provider.findItemsByAcceptanceIds(ids);
    const itemsByAcceptance = new Map<string, AcceptanceItem[]>();
    for (const item of allItems) {
      const items = itemsByAcceptance.get(item.acceptanceId) ?? [];
      items.push(item);
      itemsByAcceptance.set(item.acceptanceId, items);
    }
    return {
      data: acceptances.map((acceptance) =>
        this.toResponse(acceptance, itemsByAcceptance.get(acceptance.id) ?? []),
      ),
      pagination: {
        page: filter.page,
        limit: filter.limit,
        total,
        totalPages: Math.ceil(total / filter.limit),
      },
    };
  }

  async findOne(id: string, actor: AuthenticatedUser): Promise<AcceptanceResponseDto> {
    this.ensureInternalRead(actor);
    const acceptance = await this.getAcceptance(id);
    const items = await this.provider.findItems(id);
    return this.toResponse(acceptance, items);
  }

  async update(
    id: string,
    dto: UpdateAcceptanceDto,
    actor: AuthenticatedUser,
  ): Promise<AcceptanceResponseDto> {
    this.ensureCoordinator(actor);
    return this.dataSource.transaction(async (manager) => {
      const acceptanceRepository = manager.getRepository(Acceptance);
      const itemRepository = manager.getRepository(AcceptanceItem);
      const acceptance = await acceptanceRepository.findOne({
        where: { id, deletedFlag: false },
        lock: { mode: 'pessimistic_write' },
      });
      if (!acceptance) {
        throw new NotFoundException('Không tìm thấy phiếu nghiệm thu.');
      }
      if (acceptance.status !== AcceptanceStatus.DRAFT) {
        throw new ConflictException('Chỉ được sửa biên bản ở trạng thái nháp.');
      }

      Object.assign(acceptance, {
        ...(dto.title != null && { title: dto.title.trim() }),
        ...(dto.acceptanceDate !== undefined && { acceptanceDate: dto.acceptanceDate }),
        ...(dto.acceptanceNumber !== undefined && { acceptanceNumber: dto.acceptanceNumber?.trim() || null }),
        ...(dto.partyA != null && { partyA: dto.partyA.trim() }),
        ...(dto.partyB != null && { partyB: dto.partyB.trim() }),
        ...(dto.conclusion != null && { conclusion: dto.conclusion.trim() }),
        ...(dto.opinion !== undefined && { opinion: dto.opinion?.trim() || null }),
        modifiedBy: actor.id,
        modifiedDate: new Date(),
      });

      if (dto.items !== undefined) {
        const taskIds = dto.items.map((item) => item.sourceTaskId);
        if (new Set(taskIds).size !== taskIds.length) {
          throw new BadRequestException('Không được chọn trùng task trong biên bản.');
        }
        const groupRepository = manager.getRepository(WorkGroup);
        const taskRepository = manager.getRepository(WorkTask);
        const groups = await groupRepository.find({
          where: { workOrderId: acceptance.workOrderId, deletedFlag: false },
          select: ['id'],
        });
        const tasks = groups.length
          ? await taskRepository.find({
              where: {
                id: In(taskIds),
                workGroupId: In(groups.map((group) => group.id)),
                deletedFlag: false,
              },
              order: { sortOrder: 'ASC' },
            })
          : [];
        if (tasks.length !== taskIds.length) {
          throw new BadRequestException('Có task không thuộc phiếu công việc hoặc đã bị xóa.');
        }
        if (tasks.some((task) => !this.isCompletedTask(task.status))) {
          throw new BadRequestException('Chỉ được đưa task đã hoàn thành vào biên bản.');
        }
        const inputByTaskId = new Map(dto.items.map((item) => [item.sourceTaskId, item]));
        const replacementItems = tasks.map((task) => {
          const input = inputByTaskId.get(task.id)!;
          return this.createSnapshotItem(task, acceptance.id, actor.id, itemRepository, {
            functionName: input.functionName,
            description: input.description,
          });
        });
        const now = new Date();
        await itemRepository.update(
          { acceptanceId: acceptance.id, deletedFlag: false },
          { deletedFlag: true, modifiedBy: actor.id, modifiedDate: now },
        );
        await itemRepository.save(replacementItems);
      }

      const saved = await acceptanceRepository.save(acceptance);
      const items = await itemRepository.find({
        where: { acceptanceId: saved.id, deletedFlag: false },
        order: { createdDate: 'ASC' },
      });
      await this.audit(manager, saved, actor, AcceptanceEvent.UPDATED, {
        fields: Object.keys(dto),
      });
      return this.toResponse(saved, items);
    });
  }

  async issue(id: string, actor: AuthenticatedUser): Promise<AcceptanceResponseDto> {
    this.ensureCoordinator(actor);
    return this.dataSource.transaction(async (manager) => {
      const acceptanceRepository = manager.getRepository(Acceptance);
      const itemRepository = manager.getRepository(AcceptanceItem);
      const acceptance = await acceptanceRepository.findOne({
        where: { id, deletedFlag: false },
        lock: { mode: 'pessimistic_write' },
      });
      if (!acceptance) {
        throw new NotFoundException('Không tìm thấy phiếu nghiệm thu.');
      }
      if (acceptance.status !== AcceptanceStatus.DRAFT) {
        throw new ConflictException('Chỉ phát hành được biên bản ở trạng thái nháp.');
      }
      if (!acceptance.title.trim() || !acceptance.partyA.trim() || !acceptance.partyB.trim()) {
        throw new BadRequestException('Tên biên bản và hai bên nghiệm thu là bắt buộc.');
      }

      const existingItems = await itemRepository.find({
        where: { acceptanceId: id, deletedFlag: false },
        order: { createdDate: 'ASC' },
      });
      if (!existingItems.length) {
        throw new BadRequestException('Biên bản phải có ít nhất một task hoàn thành.');
      }
      const taskIds = existingItems.map((item) => item.sourceTaskId);
      const groups = await manager.getRepository(WorkGroup).find({
        where: { workOrderId: acceptance.workOrderId, deletedFlag: false },
        select: ['id'],
      });
      const tasks = groups.length
        ? await manager.getRepository(WorkTask).find({
            where: {
              id: In(taskIds),
              workGroupId: In(groups.map((group) => group.id)),
              deletedFlag: false,
            },
            order: { sortOrder: 'ASC' },
          })
        : [];
      if (tasks.length !== taskIds.length) {
        throw new ConflictException('Một task trong biên bản không còn tồn tại.');
      }
      if (tasks.some((task) => !this.isCompletedTask(task.status))) {
        throw new ConflictException('Task trong biên bản đã không còn ở trạng thái hoàn thành.');
      }

      const existingByTaskId = new Map(existingItems.map((item) => [item.sourceTaskId, item]));
      const issuedItems = tasks.map((task) => {
        const draftItem = existingByTaskId.get(task.id);
        return this.createSnapshotItem(task, acceptance.id, actor.id, itemRepository, {
          functionName: draftItem?.functionName,
          description: draftItem?.description,
        });
      });
      const now = new Date();
      await itemRepository.update(
        { acceptanceId: acceptance.id, deletedFlag: false },
        { deletedFlag: true, modifiedBy: actor.id, modifiedDate: now },
      );
      const issuedItemsSnapshot = await itemRepository.save(issuedItems);

      acceptance.status = AcceptanceStatus.PENDING_CONFIRMATION;
      acceptance.issuedAt = now;
      acceptance.issuedBy = actor.id;
      acceptance.modifiedBy = actor.id;
      acceptance.modifiedDate = now;
      acceptance.contentHash = this.createContentHash(acceptance, issuedItemsSnapshot);
      const saved = await acceptanceRepository.save(acceptance);
      await this.audit(manager, saved, actor, AcceptanceEvent.ISSUED, {
        version: saved.version,
        contentHash: saved.contentHash,
        taskCount: issuedItemsSnapshot.length,
      });
      return this.toResponse(saved, issuedItemsSnapshot);
    });
  }

  async remove(id: string, actor: AuthenticatedUser): Promise<{ id: string; deleted: true }> {
    this.ensureCoordinator(actor);
    return this.dataSource.transaction(async (manager) => {
      const acceptanceRepository = manager.getRepository(Acceptance);
      const acceptance = await acceptanceRepository.findOne({
        where: { id, deletedFlag: false },
        lock: { mode: 'pessimistic_write' },
      });
      if (!acceptance) {
        throw new NotFoundException('Không tìm thấy phiếu nghiệm thu.');
      }
      if (acceptance.status !== AcceptanceStatus.DRAFT) {
        throw new ConflictException('Chỉ được xóa biên bản ở trạng thái nháp.');
      }
      const now = new Date();
      acceptance.deletedFlag = true;
      acceptance.modifiedBy = actor.id;
      acceptance.modifiedDate = now;
      const saved = await acceptanceRepository.save(acceptance);
      await manager.getRepository(AcceptanceItem).update(
        { acceptanceId: saved.id, deletedFlag: false },
        { deletedFlag: true, modifiedBy: actor.id, modifiedDate: now },
      );
      await this.audit(manager, saved, actor, AcceptanceEvent.DELETED, { version: saved.version });
      return { id: saved.id, deleted: true };
    });
  }

  async preview(id: string, actor: AuthenticatedUser): Promise<{ html: string; acceptance: AcceptanceResponseDto }> {
    this.ensureInternalRead(actor);
    const acceptance = await this.getAcceptance(id);
    const items = await this.provider.findItems(id);
    const response = this.toResponse(acceptance, items);
    const rows = items.map((item) => `
      <tr>
        <td>${this.escapeHtml(item.functionName)}</td>
        <td>${this.escapeHtml(item.description)}</td>
      </tr>`).join('');
    const html = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>${this.escapeHtml(response.title)}</title></head>
      <body><h1>${this.escapeHtml(response.title)}</h1>
      <p>Mã: ${this.escapeHtml(response.code)} | Phiên bản: ${response.version}</p>
      <p>Bên A: ${this.escapeHtml(response.partyA)} | Bên B: ${this.escapeHtml(response.partyB)}</p>
      <table><thead><tr><th>Chức năng chính</th><th>Mô tả</th></tr></thead><tbody>${rows}</tbody></table>
      <p>Kết luận: ${this.escapeHtml(response.conclusion)}</p>
      <p>Ý kiến: ${this.escapeHtml(response.opinion || '')}</p>
      <div style="margin-top:60px;display:flex;justify-content:space-between">
        <div style="width:45%;text-align:center"><b>BÊN A</b><br><br><br><span>${this.escapeHtml(response.partyA)}</span></div>
        <div style="width:45%;text-align:center"><b>BÊN B</b><br><br><br><span>${this.escapeHtml(response.partyB)}</span></div>
      </div></body></html>`;
    return { html, acceptance: response };
  }

  async generatePdf(id: string, actor: AuthenticatedUser): Promise<Buffer> {
    this.ensureInternalRead(actor);
    const acceptance = await this.getAcceptance(id);
    if (acceptance.status === AcceptanceStatus.DRAFT) {
      throw new ConflictException('Chưa thể xuất PDF của biên bản dự thảo.');
    }
    const items = await this.provider.findItems(id);
    const response = this.toResponse(acceptance, items);

    const fontCandidates = [
      'C:\\Windows\\Fonts\\arial.ttf',
      '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
      '/usr/share/fonts/truetype/liberation2/LiberationSans-Regular.ttf',
    ];
    const fontPath = fontCandidates.find((path) => existsSync(path));
    const document = new PDFDocument({ size: 'A4', margin: 50 });
    const chunks: Buffer[] = [];

    return await new Promise<Buffer>((resolve, reject) => {
      document.on('data', (chunk: Buffer) => chunks.push(chunk));
      document.once('end', () => resolve(Buffer.concat(chunks)));
      document.once('error', reject);

      try {
        if (fontPath) {
          document.registerFont('Unicode', fontPath);
          document.font('Unicode');
        }

        document.fontSize(16).text(response.title, { align: 'center' });
        document.moveDown();
        document.fontSize(11);
        document.text(`Mã biên bản: ${response.code}`);
        document.text(`Phiên bản: ${response.version}`);
        document.text(`Trạng thái: ${response.status || '-'}`);
        document.text(`Số biên bản: ${response.acceptanceNumber ?? '-'}`);
        document.text(`Ngày nghiệm thu: ${response.acceptanceDate ?? '-'}`);
        document.text(`Ngày phát hành: ${response.issuedAt?.toISOString() ?? '-'}`);
        document.text(`Người phát hành: ${response.issuedBy ?? '-'}`);
        document.text(`Ngày ký: ${response.signedAt?.toISOString() ?? '-'}`);
        document.text(`Bên A: ${response.partyA}`);
        document.text(`Bên B: ${response.partyB}`);
        document.moveDown();
        document.fontSize(12).text('Chức năng chính / Mô tả');
        document.moveDown(0.5);
        const firstColumnWidth = 250;
        const secondColumnWidth = 245;
        const left = 50;
        const bottom = document.page.height - document.page.margins.bottom;
        const cellPadding = 8;
        const minimumLineHeight = 12;
        document.fontSize(10).font(fontPath ? 'Unicode' : 'Helvetica');
        const drawTableHeader = (): number => {
          const top = document.page.margins.top;
          document.rect(left, top, firstColumnWidth, 24).fillAndStroke('#ffffff', '#000000');
          document.rect(left + firstColumnWidth, top, secondColumnWidth, 24).fillAndStroke('#ffffff', '#000000');
          document.fillColor('#000000').text('Chức năng chính', left + cellPadding, top + 7, { width: firstColumnWidth - 16 });
          document.text('Mô tả', left + firstColumnWidth + cellPadding, top + 7, { width: secondColumnWidth - 16 });
          return top + 24;
        };
        let rowTop = document.y + 6;
        if (rowTop + 24 > bottom) {
          document.addPage();
          rowTop = document.page.margins.top;
        }
        const firstHeaderTop = rowTop;
        document.rect(left, firstHeaderTop, firstColumnWidth, 24).fillAndStroke('#ffffff', '#000000');
        document.rect(left + firstColumnWidth, firstHeaderTop, secondColumnWidth, 24).fillAndStroke('#ffffff', '#000000');
        document.fillColor('#000000').text('Chức năng chính', left + cellPadding, firstHeaderTop + 7, { width: firstColumnWidth - 16 });
        document.text('Mô tả', left + firstColumnWidth + cellPadding, firstHeaderTop + 7, { width: secondColumnWidth - 16 });
        rowTop = firstHeaderTop + 24;
        for (const item of response.items) {
          let functionRemaining = item.functionName ?? '';
          let descriptionRemaining = item.description ?? '';
          do {
            const availableTextHeight = bottom - rowTop - cellPadding * 2;
            if (availableTextHeight < minimumLineHeight) {
              document.addPage();
              rowTop = drawTableHeader();
              continue;
            }
            const functionSlice = takeTextSliceThatFits(
              functionRemaining,
              availableTextHeight,
              (candidate) => document.heightOfString(candidate, { width: firstColumnWidth - 16 }),
              minimumLineHeight,
            );
            const descriptionSlice = takeTextSliceThatFits(
              descriptionRemaining,
              availableTextHeight,
              (candidate) => document.heightOfString(candidate, { width: secondColumnWidth - 16 }),
              minimumLineHeight,
            );
            const functionHeight = functionSlice.text ? document.heightOfString(functionSlice.text, { width: firstColumnWidth - 16 }) : 0;
            const descriptionHeight = descriptionSlice.text ? document.heightOfString(descriptionSlice.text, { width: secondColumnWidth - 16 }) : 0;
            const fragmentHeight = Math.max(minimumLineHeight, functionHeight, descriptionHeight) + cellPadding * 2;
            document.rect(left, rowTop, firstColumnWidth, fragmentHeight).stroke('#000000');
            document.rect(left + firstColumnWidth, rowTop, secondColumnWidth, fragmentHeight).stroke('#000000');
            if (functionSlice.text) document.text(functionSlice.text, left + cellPadding, rowTop + cellPadding, { width: firstColumnWidth - 16 });
            if (descriptionSlice.text) document.text(descriptionSlice.text, left + firstColumnWidth + cellPadding, rowTop + cellPadding, { width: secondColumnWidth - 16 });
            functionRemaining = functionSlice.remainder;
            descriptionRemaining = descriptionSlice.remainder;
            rowTop += fragmentHeight;
            if (functionRemaining || descriptionRemaining) {
              document.addPage();
              rowTop = drawTableHeader();
            }
          } while (functionRemaining || descriptionRemaining);
        }

        const opinionText = response.opinion ?? '-';
        const conclusionText = `Kết luận: ${response.conclusion || '-'}`;
        const checksumText = `Checksum: ${response.contentHash ?? '-'}`;
        const summaryHeight = document.heightOfString(conclusionText, { width: 495 }) +
          document.heightOfString(checksumText, { width: 495 }) + 10;
        let summaryY = rowTop + 20;
        if (summaryY + summaryHeight + 95 > bottom) {
          document.addPage();
          summaryY = document.page.margins.top;
        }
        document.x = left;
        document.y = summaryY;
        document.text(conclusionText, left, document.y, { width: 495 });
        document.text('Ý kiến:', left, document.y + 4, { width: 495 });
        let opinionY = document.y + 4;
        let opinionRemaining = opinionText;
        while (opinionRemaining) {
          const available = bottom - opinionY;
          if (available < minimumLineHeight) {
            document.addPage();
            opinionY = document.page.margins.top;
          }
          const slice = takeTextSliceThatFits(
            opinionRemaining,
            bottom - opinionY,
            (candidate) => document.heightOfString(candidate, { width: 495 }),
            minimumLineHeight,
          );
          const height = document.heightOfString(slice.text, { width: 495 });
          document.text(slice.text, left, opinionY, { width: 495 });
          opinionY += height;
          opinionRemaining = slice.remainder;
          if (opinionRemaining) {
            document.addPage();
            opinionY = document.page.margins.top;
          }
        }
        const checksumHeight = document.heightOfString(checksumText, { width: 495 });
        if (opinionY + 4 + checksumHeight + 35 + 55 + minimumLineHeight > bottom) {
          document.addPage();
          opinionY = document.page.margins.top;
        }
        let checksumY = opinionY + 4;
        let signY = checksumY + document.heightOfString(checksumText, { width: 495 }) + 35;
        if (signY + 55 + minimumLineHeight > bottom) {
          document.addPage();
          checksumY = document.page.margins.top;
          signY = checksumY + document.heightOfString(checksumText, { width: 495 }) + 35;
        }
        document.text(checksumText, left, checksumY, { width: 495 });
        document.fontSize(11);
        document.text('BÊN A', left, signY, { width: 245, align: 'center' });
        document.text('BÊN B', 305, signY, { width: 245, align: 'center' });
        const signLabelY = signY + 55;
        document.text('(Ký, ghi rõ họ tên)', left, signLabelY, { width: 245, align: 'center' });
        document.text('(Ký, ghi rõ họ tên)', 305, signLabelY, { width: 245, align: 'center' });
        document.end();
      } catch (error) {
        reject(error);
        document.destroy();
      }
    });
  }

  private createContentHash(acceptance: Acceptance, items: AcceptanceItem[]): string {
    const payload = {
      id: acceptance.id,
      code: acceptance.code,
      workOrderId: acceptance.workOrderId,
      version: acceptance.version,
      title: acceptance.title,
      acceptanceDate: acceptance.acceptanceDate,
      acceptanceNumber: acceptance.acceptanceNumber,
      partyA: acceptance.partyA,
      partyB: acceptance.partyB,
      conclusion: acceptance.conclusion,
      opinion: acceptance.opinion,
      items: items
        .map((item) => ({
          sourceTaskId: item.sourceTaskId,
          functionName: item.functionName,
          description: item.description,
          sourceTaskSnapshot: item.sourceTaskSnapshot,
        }))
        .sort((a, b) => a.sourceTaskId.localeCompare(b.sourceTaskId)),
    };
    return createHash('sha256').update(JSON.stringify(payload)).digest('hex');
  }

  private async getAcceptance(id: string): Promise<Acceptance> {
    const acceptance = await this.provider.findAcceptance(id);
    if (!acceptance) {
      throw new NotFoundException('Không tìm thấy phiếu nghiệm thu.');
    }
    return acceptance;
  }

  private ensureCoordinator(actor: AuthenticatedUser): void {
    if (actor.role !== UserRole.COORDINATOR) {
      throw new ForbiddenException('Chỉ điều phối mới được thao tác nghiệm thu.');
    }
  }

  private ensureInternalRead(actor: AuthenticatedUser): void {
    if (![UserRole.REQUESTER, UserRole.EXECUTOR, UserRole.COORDINATOR].includes(actor.role)) {
      throw new ForbiddenException('Không có quyền xem phiếu nghiệm thu.');
    }
  }

  private async audit(
    manager: EntityManager,
    acceptance: Acceptance,
    actor: AuthenticatedUser,
    event: AcceptanceEvent,
    metadata: Record<string, unknown>,
  ): Promise<void> {
    const auditRepository = manager.getRepository(AuditLog);
    const log = auditRepository.create({
      actorType: 'user',
      actorId: actor.id,
      event,
      resourceId: acceptance.id,
      metadata,
      createdBy: actor.id,
      createdDate: new Date(),
      modifiedBy: null,
      modifiedDate: null,
      deletedFlag: false,
    });
    await auditRepository.save(log);
  }

  private toResponse(
    acceptance: Acceptance,
    items: AcceptanceItem[],
  ): AcceptanceResponseDto {
    return {
      id: acceptance.id,
      code: acceptance.code,
      workOrderId: acceptance.workOrderId,
      version: acceptance.version,
      status: acceptance.status,
      title: acceptance.title,
      acceptanceDate: acceptance.acceptanceDate,
      acceptanceNumber: acceptance.acceptanceNumber,
      partyA: acceptance.partyA,
      partyB: acceptance.partyB,
      conclusion: acceptance.conclusion,
      opinion: acceptance.opinion,
      signedAt: acceptance.signedAt,
      contentHash: acceptance.contentHash,
      issuedAt: acceptance.issuedAt,
      issuedBy: acceptance.issuedBy,
      createdAt: acceptance.createdDate,
      modifiedAt: acceptance.modifiedDate,
      items: items.map((item): AcceptanceItemResponseDto => ({
        id: item.id,
        sourceTaskId: item.sourceTaskId,
        functionName: item.functionName,
        description: item.description,
        sourceTaskSnapshot: item.sourceTaskSnapshot,
      })),
    };
  }

  private isCompletedTask(status: string): boolean {
    return ['Hoàn thành', 'completed', 'COMPLETED'].includes(status);
  }

  private createSnapshotItem(
    task: WorkTask,
    acceptanceId: string,
    actorId: string,
    itemRepository: Repository<AcceptanceItem>,
    overrides: { functionName?: string; description?: string } = {},
  ): AcceptanceItem {
    const now = new Date();
    return itemRepository.create({
      acceptanceId,
      sourceTaskId: task.id,
      functionName: (overrides.functionName?.trim() || task.title).slice(0, 255),
      description: overrides.description?.trim() || task.category || task.title,
      sourceTaskSnapshot: {
        id: task.id,
        title: task.title,
        category: task.category,
        priority: task.priority,
        startDate: task.startDate,
        endDate: task.endDate,
        estimatedDays: task.estimatedDays,
        status: task.status,
        sortOrder: task.sortOrder,
      },
      createdBy: actorId,
      createdDate: now,
      modifiedBy: null,
      modifiedDate: null,
      deletedFlag: false,
    });
  }

  private escapeHtml(value: string): string {
    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }
}
