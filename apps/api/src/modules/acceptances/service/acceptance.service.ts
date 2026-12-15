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
import { AuthenticatedUser } from '../../auth/auth.types';
import { UserRole } from '../../auth/constants/enums/user-role.enum';
import { Acceptance, AcceptanceItem, WorkTask } from '../../../database/entities';
import { AcceptanceStatus } from '../constants/acceptance-status.enum';
import { AcceptanceEvent } from '../constants/acceptance-event.enum';
import { ListAcceptancesQuery } from '../dtos/query/list-acceptances.query';
import type { PaginatedAcceptancesInterface } from '../interfaces/acceptance.interface';
import { AcceptanceProvider } from '../provider/acceptance.provider';
import { CreateAcceptanceFromTasksDto } from '../dtos/request/create-acceptance-from-tasks.dto';
import { UpdateAcceptanceDto } from '../dtos/request/update-acceptance.dto';
import {
  AcceptanceResponseDto,
  AcceptanceItemResponseDto,
} from '../dtos/response/acceptance-response.dto';

@Injectable()
export class AcceptanceService {
  constructor(private readonly provider: AcceptanceProvider) {}

  async createFromTasks(
    dto: CreateAcceptanceFromTasksDto,
    actor: AuthenticatedUser,
  ): Promise<AcceptanceResponseDto> {
    this.ensureCoordinator(actor);
    const workOrder = await this.provider.findWorkOrder(dto.workOrderId);
    if (!workOrder) {
      throw new NotFoundException('Không tìm thấy phiếu công việc.');
    }

    const tasks = await this.provider.findTasksForWorkOrder(dto.taskIds, dto.workOrderId);
    if (tasks.length !== dto.taskIds.length) {
      throw new BadRequestException('Có task không tồn tại hoặc đã bị xóa.');
    }
    const incomplete = tasks.find(
      (task) => !['Hoàn thành', 'completed', 'COMPLETED'].includes(task.status),
    );
    if (incomplete) {
      throw new BadRequestException('Chỉ được tạo nghiệm thu từ task đã hoàn thành.');
    }

    const version = (await this.provider.findLatestVersion(dto.workOrderId)) + 1;
    const acceptance = this.provider.createAcceptance({
      code: await this.provider.nextCode(),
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
      createdDate: new Date(),
      modifiedBy: null,
      modifiedDate: null,
      deletedFlag: false,
    });
    const saved = await this.provider.saveAcceptance(acceptance);
    const items = tasks.map((task) => this.createSnapshotItem(task, saved.id, actor.id));
    await this.provider.saveItems(items);
    await this.audit(saved, actor, AcceptanceEvent.CREATED, {
      workOrderId: dto.workOrderId,
      taskIds: dto.taskIds,
      version,
    });
    return this.toResponse(saved, items);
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
    const acceptance = await this.getAcceptance(id);
    if (acceptance.status !== AcceptanceStatus.DRAFT) {
      throw new ConflictException('Chỉ được sửa biên bản ở trạng thái nháp.');
    }

    Object.assign(acceptance, {
      ...(dto.title !== undefined && { title: dto.title.trim() }),
      ...(dto.acceptanceDate !== undefined && { acceptanceDate: dto.acceptanceDate }),
      ...(dto.acceptanceNumber !== undefined && { acceptanceNumber: dto.acceptanceNumber.trim() }),
      ...(dto.partyA !== undefined && { partyA: dto.partyA.trim() }),
      ...(dto.partyB !== undefined && { partyB: dto.partyB.trim() }),
      ...(dto.conclusion !== undefined && { conclusion: dto.conclusion.trim() }),
      ...(dto.opinion !== undefined && { opinion: dto.opinion.trim() }),
      modifiedBy: actor.id,
      modifiedDate: new Date(),
    });
    let replacementItems: AcceptanceItem[] | undefined;
    if (dto.items !== undefined) {
      const taskIds = dto.items.map((item) => item.sourceTaskId);
      if (new Set(taskIds).size !== taskIds.length) {
        throw new BadRequestException('Không được chọn trùng task trong biên bản.');
      }
      const tasks = await this.provider.findTasksForWorkOrder(taskIds, acceptance.workOrderId);
      if (tasks.length !== taskIds.length) {
        throw new BadRequestException('Có task không thuộc phiếu công việc hoặc đã bị xóa.');
      }
      if (tasks.some((task) => !this.isCompletedTask(task.status))) {
        throw new BadRequestException('Chỉ được đưa task đã hoàn thành vào biên bản.');
      }
      const inputByTaskId = new Map(dto.items.map((item) => [item.sourceTaskId, item]));
      replacementItems = tasks.map((task) => {
        const input = inputByTaskId.get(task.id)!;
        return this.createSnapshotItem(task, acceptance.id, actor.id, {
          functionName: input.functionName,
          description: input.description,
        });
      });
    }

    const saved = await this.provider.saveAcceptance(acceptance);
    if (replacementItems) {
      await this.provider.replaceItems(saved.id, replacementItems, actor.id);
    }
    const items = await this.provider.findItems(saved.id);
    await this.audit(saved, actor, AcceptanceEvent.UPDATED, {
      fields: Object.keys(dto),
    });
    return this.toResponse(saved, items);
  }

  async issue(id: string, actor: AuthenticatedUser): Promise<AcceptanceResponseDto> {
    this.ensureCoordinator(actor);
    const acceptance = await this.getAcceptance(id);
    if (acceptance.status !== AcceptanceStatus.DRAFT) {
      throw new ConflictException('Chỉ phát hành được biên bản ở trạng thái nháp.');
    }
    if (!acceptance.title.trim() || !acceptance.partyA.trim() || !acceptance.partyB.trim()) {
      throw new BadRequestException('Tên biên bản và hai bên nghiệm thu là bắt buộc.');
    }

    const existingItems = await this.provider.findItems(id);
    if (!existingItems.length) {
      throw new BadRequestException('Biên bản phải có ít nhất một task hoàn thành.');
    }
    const taskIds = existingItems.map((item) => item.sourceTaskId);
    const tasks = await this.provider.findTasksForWorkOrder(taskIds, acceptance.workOrderId);
    if (tasks.length !== taskIds.length) {
      throw new ConflictException('Một task trong biên bản không còn tồn tại.');
    }
    const incomplete = tasks.find(
      (task) => !['Hoàn thành', 'completed', 'COMPLETED'].includes(task.status),
    );
    if (incomplete) {
      throw new ConflictException('Task trong biên bản đã không còn ở trạng thái hoàn thành.');
    }

    const existingByTaskId = new Map(
      existingItems.map((item) => [item.sourceTaskId, item]),
    );
    const issuedItems = tasks.map((task) => {
      const draftItem = existingByTaskId.get(task.id);
      return this.createSnapshotItem(task, acceptance.id, actor.id, {
        functionName: draftItem?.functionName,
        description: draftItem?.description,
      });
    });
    await this.provider.replaceItems(acceptance.id, issuedItems, actor.id);
    const issuedItemsSnapshot = await this.provider.findItems(acceptance.id);

    acceptance.status = AcceptanceStatus.PENDING_CONFIRMATION;
    acceptance.issuedAt = new Date();
    acceptance.issuedBy = actor.id;
    acceptance.modifiedBy = actor.id;
    acceptance.modifiedDate = acceptance.issuedAt;
    acceptance.contentHash = this.createContentHash(acceptance, issuedItemsSnapshot);
    const saved = await this.provider.saveAcceptance(acceptance);
    await this.audit(saved, actor, AcceptanceEvent.ISSUED, {
      version: saved.version,
      contentHash: saved.contentHash,
      taskCount: issuedItemsSnapshot.length,
    });
    return this.toResponse(saved, issuedItemsSnapshot);
  }

  async remove(id: string, actor: AuthenticatedUser): Promise<{ id: string; deleted: true }> {
    this.ensureCoordinator(actor);
    const acceptance = await this.getAcceptance(id);
    if (acceptance.status !== AcceptanceStatus.DRAFT) {
      throw new ConflictException('Chỉ được xóa biên bản ở trạng thái nháp.');
    }
    const now = new Date();
    acceptance.deletedFlag = true;
    acceptance.modifiedBy = actor.id;
    acceptance.modifiedDate = now;
    const saved = await this.provider.saveAcceptance(acceptance);
    await this.provider.softDeleteItems(saved.id, actor.id, now);
    await this.audit(saved, actor, AcceptanceEvent.DELETED, { version: saved.version });
    return { id: saved.id, deleted: true };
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
        const tableTop = document.y;
        const firstColumnWidth = 250;
        const secondColumnWidth = 245;
        document.fontSize(10).font(fontPath ? 'Unicode' : 'Helvetica');
        document.rect(50, tableTop, firstColumnWidth, 24).fillAndStroke('#ffffff', '#000000');
        document.rect(50 + firstColumnWidth, tableTop, secondColumnWidth, 24).fillAndStroke('#ffffff', '#000000');
        document.fillColor('#000000').text('Chức năng chính', 58, tableTop + 7, { width: firstColumnWidth - 16 });
        document.text('Mô tả', 58 + firstColumnWidth, tableTop + 7, { width: secondColumnWidth - 16 });
        let rowTop = tableTop + 24;
        response.items.forEach((item) => {
          const functionText = item.functionName ?? '';
          const descriptionText = item.description ?? '';
          const rowHeight = Math.max(
            32,
            document.heightOfString(functionText, { width: firstColumnWidth - 16 }),
            document.heightOfString(descriptionText, { width: secondColumnWidth - 16 }),
          ) + 16;
          document.rect(50, rowTop, firstColumnWidth, rowHeight).stroke('#000000');
          document.rect(50 + firstColumnWidth, rowTop, secondColumnWidth, rowHeight).stroke('#000000');
          document.text(functionText, 58, rowTop + 8, { width: firstColumnWidth - 16 });
          document.text(descriptionText, 58 + firstColumnWidth, rowTop + 8, { width: secondColumnWidth - 16 });
          rowTop += rowHeight;
        });
        document.moveDown();
        document.y = rowTop + 20;
        document.text(`Kết luận: ${response.conclusion || '-'}`);
        document.text(`Ý kiến: ${response.opinion ?? '-'}`);
        document.text(`Checksum: ${response.contentHash ?? '-'}`);
        document.moveDown(2);
        document.fontSize(11);
        document.text('BÊN A', 50, document.y, { width: 245, align: 'center' });
        document.text('BÊN B', 305, document.y - document.currentLineHeight(), { width: 245, align: 'center' });
        document.moveDown(4);
        document.text('(Ký, ghi rõ họ tên)', 50, document.y - document.currentLineHeight() * 2, { width: 245, align: 'center' });
        document.text('(Ký, ghi rõ họ tên)', 305, document.y - document.currentLineHeight(), { width: 245, align: 'center' });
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
    acceptance: Acceptance,
    actor: AuthenticatedUser,
    event: AcceptanceEvent,
    metadata: Record<string, unknown>,
  ): Promise<void> {
    const log = this.provider.createAudit({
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
    await this.provider.saveAudit(log);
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
    overrides: { functionName?: string; description?: string } = {},
  ): AcceptanceItem {
    const now = new Date();
    return this.provider.createItem({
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
