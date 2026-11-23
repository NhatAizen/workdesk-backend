import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuthenticatedUser } from '../../auth/auth.types';
import { UserRole } from '../../auth/constants/enums/user-role.enum';
import { SupportRequest } from '../../../database/entities';
import { CreateSupportRequestDto } from '../dtos/request/create-support-request.dto';
import { UpdateSupportRequestDto } from '../dtos/request/update-support-request.dto';
import { UpdateSupportRequestStatusDto } from '../dtos/request/update-support-request-status.dto';
import { ListSupportRequestsQuery } from '../dtos/query/list-support-requests.query';
import { SupportRequestResponseDto } from '../dtos/response/support-request-response.dto';
import { SupportRequestCategory } from '../constants/enums/support-request-category.enum';
import { SupportRequestEvent } from '../constants/enums/support-request-event.enum';
import { SupportRequestPriority } from '../constants/enums/support-request-priority.enum';
import { SupportRequestStatus } from '../constants/enums/support-request-status.enum';
import { SupportRequestErrorMessage } from '../constants/support-request-error-message';
import { SupportRequestProvider } from '../provider/support-request.provider';
import { AssignSupportRequestDto } from '../dtos/request/assign-support-request.dto';
import { CloseSupportRequestDto } from '../dtos/request/close-support-request.dto';
import { SupportRequestHistoryDto } from '../dtos/response/support-request-history.dto';
import { SupportRequestAttachmentDto } from '../dtos/response/support-request-attachment.dto';
import { Attachment } from '../../../database/entities';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { extname, resolve } from 'node:path';

@Injectable()
export class SupportRequestService {
  constructor(private readonly provider: SupportRequestProvider) {}

  async create(
    dto: CreateSupportRequestDto,
    actor: AuthenticatedUser,
  ): Promise<SupportRequestResponseDto> {
    const request = this.provider.create({
      code: await this.nextCode(),
      title: dto.title.trim(),
      requesterId: actor.id,
      departmentId: dto.departmentId ?? actor.departmentId ?? null,
      priority: dto.priority ?? SupportRequestPriority.MEDIUM,
      category: dto.category ?? SupportRequestCategory.SUPPORT,
      description: dto.description?.trim() ?? '',
      status: SupportRequestStatus.NEW,
      closedAt: null,
      assigneeId: null,
      closeReason: null,
      createdBy: actor.id,
      createdDate: new Date(),
      modifiedBy: null,
      modifiedDate: null,
      deletedFlag: false,
    });
    const saved = await this.provider.save(request);
    await this.audit(saved, actor, SupportRequestEvent.CREATED);
    return this.toResponse(saved);
  }

  async findAll(
    query: ListSupportRequestsQuery,
    actor: AuthenticatedUser,
  ): Promise<SupportRequestResponseDto[]> {
    const requesterId = actor.role === UserRole.REQUESTER ? actor.id : undefined;
    const assigneeId = actor.role === UserRole.EXECUTOR ? actor.id : undefined;
    const requests = await this.provider.findAll(query, requesterId, assigneeId);
    return requests.map((request) => this.toResponse(request));
  }

  async findOne(id: string, actor: AuthenticatedUser): Promise<SupportRequestResponseDto> {
    const request = await this.getAccessibleRequest(id, actor);
    return this.toResponse(request);
  }

  async update(
    id: string,
    dto: UpdateSupportRequestDto,
    actor: AuthenticatedUser,
  ): Promise<SupportRequestResponseDto> {
    const request = await this.getAccessibleRequest(id, actor);
    this.ensureNotClosed(request);
    this.ensureCanOperate(request, actor);

    Object.assign(request, {
      ...(dto.title !== undefined && { title: dto.title.trim() }),
      ...(dto.departmentId !== undefined && { departmentId: dto.departmentId }),
      ...(dto.priority !== undefined && { priority: dto.priority }),
      ...(dto.category !== undefined && { category: dto.category }),
      ...(dto.description !== undefined && { description: dto.description.trim() }),
      modifiedBy: actor.id,
      modifiedDate: new Date(),
    });

    const saved = await this.provider.save(request);
    await this.audit(saved, actor, SupportRequestEvent.UPDATED);
    return this.toResponse(saved);
  }

  async updateStatus(
    id: string,
    dto: UpdateSupportRequestStatusDto,
    actor: AuthenticatedUser,
  ): Promise<SupportRequestResponseDto> {
    const request = await this.getAccessibleRequest(id, actor);
    this.ensureOperator(request, actor);
    this.ensureNotClosed(request);
    if (!this.canTransition(request.status as SupportRequestStatus, dto.status)) {
      throw new BadRequestException(
        SupportRequestErrorMessage.INVALID_STATUS_TRANSITION,
      );
    }

    const previousStatus = request.status as SupportRequestStatus;
    request.status = dto.status;
    request.modifiedBy = actor.id;
    request.modifiedDate = new Date();
    if (dto.status === SupportRequestStatus.CLOSED) {
      request.closedAt = new Date();
    }

    const saved = await this.provider.save(request);
    await this.audit(saved, actor, SupportRequestEvent.STATUS_UPDATED, {
    from: previousStatus,
      to: dto.status,
    });
    return this.toResponse(saved);
  }

  async close(
    id: string,
    dto: CloseSupportRequestDto,
    actor: AuthenticatedUser,
  ): Promise<SupportRequestResponseDto> {
    const request = await this.getAccessibleRequest(id, actor);
    this.ensureOperator(request, actor);
    if (request.status === SupportRequestStatus.CLOSED) {
      throw new ConflictException(SupportRequestErrorMessage.ALREADY_CLOSED);
    }

    request.status = SupportRequestStatus.CLOSED;
    request.closedAt = new Date();
    request.closeReason = dto.reason.trim();
    request.modifiedBy = actor.id;
    request.modifiedDate = new Date();

    const saved = await this.provider.save(request);
    await this.audit(saved, actor, SupportRequestEvent.CLOSED, {
      reason: saved.closeReason,
    });
    return this.toResponse(saved);
  }

  async assign(
    id: string,
    dto: AssignSupportRequestDto,
    actor: AuthenticatedUser,
  ): Promise<SupportRequestResponseDto> {
    if (actor.role !== UserRole.COORDINATOR) {
      throw new ForbiddenException(SupportRequestErrorMessage.NOT_FOUND);
    }
    const request = await this.getAccessibleRequest(id, actor);
    this.ensureNotClosed(request);
    const assignee = await this.provider.findUserById(dto.assigneeId);
    if (
      !assignee ||
      assignee.deletedFlag ||
      assignee.status !== 'active' ||
      ![UserRole.EXECUTOR, UserRole.COORDINATOR].includes(assignee.role as UserRole)
    ) {
      throw new BadRequestException('Người phụ trách không hợp lệ.');
    }

    request.assigneeId = assignee.id;
    request.modifiedBy = actor.id;
    request.modifiedDate = new Date();
    const saved = await this.provider.save(request);
    await this.audit(saved, actor, SupportRequestEvent.UPDATED, {
      assigneeId: assignee.id,
    });
    return this.toResponse(saved);
  }

  async getHistory(
    id: string,
    actor: AuthenticatedUser,
  ): Promise<SupportRequestHistoryDto[]> {
    await this.getAccessibleRequest(id, actor);
    const logs = await this.provider.findAuditByResource(id);
    return logs.map((log) => ({
      id: log.id,
      actorId: log.actorId,
      event: log.event,
      metadata: log.metadata,
      createdAt: log.createdDate,
    }));
  }

  async listAttachments(
    id: string,
    actor: AuthenticatedUser,
  ): Promise<SupportRequestAttachmentDto[]> {
    await this.getAccessibleRequest(id, actor);
    const attachments = await this.provider.findAttachments(id);
    return attachments.map((attachment) => this.toAttachmentResponse(attachment));
  }

  async findAttachment(
    requestId: string,
    attachmentId: string,
    actor: AuthenticatedUser,
  ): Promise<Attachment> {
    await this.getAccessibleRequest(requestId, actor);
    const attachment = await this.provider.findAttachmentById(attachmentId);
    if (!attachment || attachment.parentType !== 'support_request' || attachment.parentId !== requestId) {
      throw new NotFoundException('Không tìm thấy tệp đính kèm.');
    }
    this.validateAttachmentFile(attachment.fileName, attachment.mime);
    return attachment;
  }

  async uploadAttachment(
    requestId: string,
    file: {
      originalname: string;
      mimetype: string;
      size: number;
      buffer: Buffer;
    },
    actor: AuthenticatedUser,
  ): Promise<SupportRequestAttachmentDto> {
    const request = await this.getAccessibleRequest(requestId, actor);
    if (actor.role === UserRole.EXECUTOR) {
      this.ensureOperator(request, actor);
    }
    if (actor.role === UserRole.REQUESTER && request.requesterId !== actor.id) {
      throw new ForbiddenException(SupportRequestErrorMessage.NOT_FOUND);
    }
    if (!file?.buffer?.length) {
      throw new BadRequestException('Tệp đính kèm không được rỗng.');
    }
    if (file.size > 10 * 1024 * 1024) {
      throw new BadRequestException('Tệp đính kèm không được vượt quá 10 MB.');
    }
    this.validateAttachmentFile(file.originalname, file.mimetype);

    const checksum = createHash('sha256').update(file.buffer).digest('hex');
    const storageDir = resolve(process.env.PRIVATE_UPLOAD_DIR ?? 'storage/support-requests');
    await mkdir(storageDir, { recursive: true });
    const safeExtension = extname(file.originalname).slice(0, 10).toLowerCase();
    const storageKey = `${randomUUID()}${safeExtension}`;
    await writeFile(resolve(storageDir, storageKey), file.buffer, { flag: 'wx' });

    const attachment = this.provider.createAttachment({
      parentType: 'support_request',
      parentId: requestId,
      storageKey,
      fileName: this.sanitizeFileName(file.originalname),
      mime: file.mimetype,
      size: String(file.size),
      checksum,
      createdBy: actor.id,
      createdDate: new Date(),
      modifiedBy: null,
      modifiedDate: null,
      deletedFlag: false,
    });
    const saved = await this.provider.saveAttachment(attachment);
    await this.audit(request, actor, SupportRequestEvent.UPDATED, {
      attachmentId: saved.id,
      fileName: saved.fileName,
    });
    return this.toAttachmentResponse(saved);
  }

  async deleteAttachment(
    requestId: string,
    attachmentId: string,
    actor: AuthenticatedUser,
  ): Promise<void> {
    if (actor.role !== UserRole.COORDINATOR) {
      throw new ForbiddenException(SupportRequestErrorMessage.NOT_FOUND);
    }
    const request = await this.getAccessibleRequest(requestId, actor);
    const attachment = await this.findAttachment(requestId, attachmentId, actor);
    await this.provider.deleteAttachment(attachment);
    const storageDir = resolve(process.env.PRIVATE_UPLOAD_DIR ?? 'storage/support-requests');
    await unlink(resolve(storageDir, attachment.storageKey)).catch(() => undefined);
    await this.audit(
      request,
      actor,
      SupportRequestEvent.UPDATED,
      { attachmentId, deletedFileName: attachment.fileName },
    );
  }

  private async getAccessibleRequest(
    id: string,
    actor: AuthenticatedUser,
  ): Promise<SupportRequest> {
    const request = await this.provider.findById(id);
    if (!request) {
      throw new NotFoundException(SupportRequestErrorMessage.NOT_FOUND);
    }

    if (actor.role === UserRole.REQUESTER && request.requesterId !== actor.id) {
      throw new ForbiddenException(SupportRequestErrorMessage.NOT_FOUND);
    }
    if (actor.role === UserRole.EXECUTOR && request.assigneeId !== actor.id) {
      throw new ForbiddenException(SupportRequestErrorMessage.NOT_FOUND);
    }
    return request;
  }

  private ensureNotClosed(request: SupportRequest): void {
    if (request.status === SupportRequestStatus.CLOSED) {
      throw new ConflictException(SupportRequestErrorMessage.CLOSED);
    }
  }

  private ensureCanOperate(request: SupportRequest, actor: AuthenticatedUser): void {
    if (actor.role === UserRole.REQUESTER && request.requesterId !== actor.id) {
      throw new ForbiddenException(SupportRequestErrorMessage.NOT_FOUND);
    }
  }

  private ensureOperator(request: SupportRequest, actor: AuthenticatedUser): void {
    if (actor.role === UserRole.COORDINATOR) return;
    if (actor.role === UserRole.EXECUTOR && request.assigneeId === actor.id) return;
    throw new ForbiddenException(SupportRequestErrorMessage.NOT_FOUND);
  }

  private canTransition(
    current: SupportRequestStatus,
    next: SupportRequestStatus,
  ): boolean {
    const transitions: Record<SupportRequestStatus, SupportRequestStatus[]> = {
      [SupportRequestStatus.NEW]: [
        SupportRequestStatus.RECEIVED,
        SupportRequestStatus.CLOSED,
      ],
      [SupportRequestStatus.RECEIVED]: [
        SupportRequestStatus.IN_PROGRESS,
        SupportRequestStatus.CLOSED,
      ],
      [SupportRequestStatus.IN_PROGRESS]: [
        SupportRequestStatus.COMPLETED,
        SupportRequestStatus.CLOSED,
      ],
      [SupportRequestStatus.COMPLETED]: [SupportRequestStatus.CLOSED],
      [SupportRequestStatus.CLOSED]: [],
    };
    return transitions[current]?.includes(next) ?? false;
  }

  private validateAttachmentFile(fileName: string, mimeType: string): void {
    const extension = extname(fileName).toLowerCase();
    const normalizedMime = mimeType.toLowerCase().split(';')[0].trim();
    const allowed: Record<string, string[]> = {
      '.pdf': ['application/pdf'],
      '.jpg': ['image/jpeg'],
      '.jpeg': ['image/jpeg'],
      '.png': ['image/png'],
      '.gif': ['image/gif'],
      '.txt': ['text/plain'],
      '.csv': ['text/csv', 'application/vnd.ms-excel'],
      '.doc': ['application/msword'],
      '.docx': ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
      '.xls': ['application/vnd.ms-excel'],
      '.xlsx': ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
      '.ppt': ['application/vnd.ms-powerpoint'],
      '.pptx': ['application/vnd.openxmlformats-officedocument.presentationml.presentation'],
      '.zip': ['application/zip', 'application/x-zip-compressed'],
    };
    if (!allowed[extension]?.includes(normalizedMime)) {
      throw new BadRequestException('Định dạng tệp không được phép.');
    }
  }

  private sanitizeFileName(fileName: string): string {
    return fileName
      .normalize('NFKC')
      .replace(/[<>:"/\\|?*\u0000-\u001F]/g, '_')
      .replace(/[^\p{L}\p{N}._ -]/gu, '_')
      .replace(/^\.+/, '')
      .trim()
      .slice(0, 255) || 'attachment';
  }

  private async nextCode(): Promise<string> {
    return this.provider.nextCode();
  }

  private async audit(
    request: SupportRequest,
    actor: AuthenticatedUser,
    event: SupportRequestEvent,
    metadata: Record<string, unknown> = {},
  ): Promise<void> {
    const log = this.provider.createAuditLog({
      actorType: 'user',
      actorId: actor.id,
      event,
      resourceId: request.id,
      metadata,
      createdBy: actor.id,
      createdDate: new Date(),
      modifiedBy: null,
      modifiedDate: null,
      deletedFlag: false,
    });
    await this.provider.saveAuditLog(log);
  }

  private toResponse(request: SupportRequest): SupportRequestResponseDto {
    return {
      id: request.id,
      code: request.code,
      title: request.title,
      requesterId: request.requesterId,
      departmentId: request.departmentId,
      priority: request.priority as SupportRequestPriority,
      category: request.category as SupportRequestCategory,
      description: request.description,
      status: request.status as SupportRequestStatus,
      createdAt: request.createdDate,
      closedAt: request.closedAt,
      assigneeId: request.assigneeId,
      closeReason: request.closeReason,
    };
  }

  private toAttachmentResponse(attachment: Attachment): SupportRequestAttachmentDto {
    return {
      id: attachment.id,
      fileName: attachment.fileName,
      mime: attachment.mime,
      size: Number(attachment.size),
      checksum: attachment.checksum,
      createdAt: attachment.createdDate,
    };
  }
}
