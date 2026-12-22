import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { DataSource, EntityManager, QueryFailedError } from 'typeorm';
import {
  AuditLog,
  SupportRequest,
  SupportRequestCategory,
  SupportRequestPriority,
  SupportRequestStatus,
  User,
} from '../../../database/entities';
import { AuthenticatedUser } from '../../auth/auth.types';
import { UserRole } from '../../auth/constants/enums/user-role.enum';
import { AssignSupportRequestDto } from '../dto/request/assign-support-request.dto';
import { CloseSupportRequestDto } from '../dto/request/close-support-request.dto';
import { CreateSupportRequestDto } from '../dto/request/create-support-request.dto';
import { ListSupportRequestsQuery } from '../dto/query/list-support-requests.query';
import { ResolveSupportRequestDto } from '../dto/request/resolve-support-request.dto';
import { RejectSupportRequestDto } from '../dto/request/reject-support-request.dto';
import { SupportRequestResponseDto } from '../dto/response/support-request-response.dto';
import { UpdateSupportRequestDto } from '../dto/request/update-support-request.dto';
import { SupportRequestEvent } from '../constants/support-request-event.enum';
import { SupportRequestProvider } from '../provider/support-request.provider';
import type { PaginatedSupportRequestsInterface } from '../interfaces/support-request.interface';

@Injectable()
export class SupportRequestService {
  private readonly codeAttempts = 5;

  constructor(
    private readonly provider: SupportRequestProvider,
    private readonly dataSource: DataSource,
  ) {}

  async create(dto: CreateSupportRequestDto, actor: AuthenticatedUser): Promise<SupportRequestResponseDto> {
    const now = new Date();
    for (let attempt = 0; attempt < this.codeAttempts; attempt += 1) {
      try {
        return await this.dataSource.transaction(async (manager) => {
          const requestRepository = manager.getRepository(SupportRequest);
          const request = requestRepository.create({
            code: this.createCode(now),
            title: dto.title.trim(),
            description: dto.description?.trim() ?? null,
            category: dto.category ?? SupportRequestCategory.SUPPORT,
            priority: dto.priority ?? SupportRequestPriority.MEDIUM,
            status: SupportRequestStatus.NEW,
            requesterId: actor.id,
            departmentId: dto.departmentId !== undefined ? dto.departmentId : actor.departmentId,
            assigneeId: null,
            closedAt: null,
            closeReason: null,
            createdBy: actor.id,
            createdDate: now,
            modifiedBy: null,
            modifiedDate: null,
            deletedFlag: false,
          });
          const saved = await requestRepository.save(request);
          await this.audit(manager, saved, actor, SupportRequestEvent.CREATED);
          return this.toResponse(saved);
        });
      } catch (error) {
        if (!this.isCodeConflict(error)) throw error;
      }
    }
    throw new ConflictException('Không thể tạo mã phiếu duy nhất sau nhiều lần thử.');
  }

  async findAll(
    filter: ListSupportRequestsQuery,
    actor: AuthenticatedUser,
  ): Promise<PaginatedSupportRequestsInterface> {
    const requesterId = actor.role === UserRole.REQUESTER ? actor.id : undefined;
    const assigneeId = actor.role === UserRole.EXECUTOR ? actor.id : undefined;
    const { requests, total } = await this.provider.findAll(filter, requesterId, assigneeId);
    return {
      data: requests.map((request) => this.toResponse(request)),
      pagination: {
        page: filter.page,
        limit: filter.limit,
        total,
        totalPages: Math.ceil(total / filter.limit),
      },
    };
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
    return this.dataSource.transaction(async (manager) => {
      const request = await this.getAccessibleRequest(id, actor, manager);
      this.ensureNotClosed(request);
      if (actor.role === UserRole.REQUESTER && request.requesterId !== actor.id) {
        throw new ForbiddenException('Không có quyền sửa phiếu này.');
      }
      if (actor.role === UserRole.EXECUTOR && request.assigneeId !== actor.id) {
        throw new ForbiddenException('Không có quyền sửa phiếu này.');
      }
      if (dto.status === SupportRequestStatus.CLOSED) {
        throw new BadRequestException('Dùng endpoint đóng phiếu để chuyển sang trạng thái CLOSED.');
      }
      if (dto.status === SupportRequestStatus.RESOLVED) {
        throw new BadRequestException('Dùng endpoint báo cáo hoàn thành để chuyển sang trạng thái RESOLVED.');
      }
      if (dto.status !== undefined && actor.role === UserRole.REQUESTER) {
        throw new ForbiddenException('Chỉ người thực hiện hoặc điều phối mới được cập nhật trạng thái.');
      }
      if (
        dto.status === SupportRequestStatus.IN_PROGRESS &&
        request.status !== SupportRequestStatus.NEW &&
        request.status !== SupportRequestStatus.IN_PROGRESS
      ) {
        throw new ConflictException('Phiếu đã thay đổi trạng thái; tải lại rồi thử lại.');
      }
      if (
        dto.status !== undefined &&
        dto.status !== request.status &&
        !(request.status === SupportRequestStatus.NEW && dto.status === SupportRequestStatus.IN_PROGRESS)
      ) {
        throw new ConflictException('Phiếu đã thay đổi trạng thái; tải lại rồi thử lại.');
      }

      Object.assign(request, {
        ...(dto.title !== undefined && { title: dto.title.trim() }),
        ...(dto.description !== undefined && { description: dto.description?.trim() ?? null }),
        ...(dto.category !== undefined && { category: dto.category }),
        ...(dto.priority !== undefined && { priority: dto.priority }),
        ...(dto.status !== undefined && { status: dto.status }),
        ...(dto.departmentId !== undefined && { departmentId: dto.departmentId }),
        modifiedBy: actor.id,
        modifiedDate: new Date(),
      });

      const saved = await manager.getRepository(SupportRequest).save(request);
      await this.audit(manager, saved, actor, SupportRequestEvent.UPDATED, { fields: Object.keys(dto) });
      return this.toResponse(saved);
    });
  }

  async assign(
    id: string,
    dto: AssignSupportRequestDto,
    actor: AuthenticatedUser,
  ): Promise<SupportRequestResponseDto> {
    if (actor.role !== UserRole.COORDINATOR) {
      throw new ForbiddenException('Chỉ điều phối mới được gán người xử lý.');
    }
    return this.dataSource.transaction(async (manager) => {
      const request = await this.getAccessibleRequest(id, actor, manager);
      this.ensureNotClosed(request);

      let assigneeId: string | null = null;
      if (dto.assigneeId) {
        const assignee = await manager.getRepository(User).findOne({
          where: { id: dto.assigneeId, deletedFlag: false },
        });
        if (
          !assignee ||
          assignee.status !== 'active' ||
          ![UserRole.EXECUTOR, UserRole.COORDINATOR].includes(assignee.role as UserRole)
        ) {
          throw new BadRequestException('Người xử lý không hợp lệ.');
        }
        assigneeId = assignee.id;
      }

      request.assigneeId = assigneeId;
      request.modifiedBy = actor.id;
      request.modifiedDate = new Date();
      const saved = await manager.getRepository(SupportRequest).save(request);
      await this.audit(manager, saved, actor, SupportRequestEvent.ASSIGNED, { assigneeId });
      return this.toResponse(saved);
    });
  }

  async close(
    id: string,
    dto: CloseSupportRequestDto,
    actor: AuthenticatedUser,
  ): Promise<SupportRequestResponseDto> {
    if (actor.role !== UserRole.COORDINATOR) {
      throw new ForbiddenException('Chỉ điều phối mới được nghiệm thu và đóng phiếu.');
    }
    return this.dataSource.transaction(async (manager) => {
      const request = await this.getAccessibleRequest(id, actor, manager);
      if (request.status !== SupportRequestStatus.RESOLVED) {
        throw new ConflictException('Phiếu đã thay đổi trạng thái; tải lại rồi thử lại.');
      }

      request.status = SupportRequestStatus.CLOSED;
      request.closedAt = new Date();
      request.closeReason = dto.closeReason?.trim() || null;
      request.modifiedBy = actor.id;
      request.modifiedDate = new Date();
      const saved = await manager.getRepository(SupportRequest).save(request);
      await this.audit(manager, saved, actor, SupportRequestEvent.CLOSED, { closeReason: saved.closeReason });
      return this.toResponse(saved);
    });
  }

  async resolve(
    id: string,
    dto: ResolveSupportRequestDto,
    actor: AuthenticatedUser,
  ): Promise<SupportRequestResponseDto> {
    if (actor.role !== UserRole.EXECUTOR) {
      throw new ForbiddenException('Chỉ người thực hiện mới được báo cáo hoàn thành.');
    }
    return this.dataSource.transaction(async (manager) => {
      const request = await this.getLockedRequest(id, manager);
      if (!request) {
        throw new NotFoundException('Không tìm thấy phiếu hỗ trợ.');
      }
      if (request.assigneeId !== actor.id) {
        throw new ForbiddenException('Chỉ người được phân công mới được báo cáo hoàn thành.');
      }
      if (request.status !== SupportRequestStatus.IN_PROGRESS) {
        throw new ConflictException('Phiếu đã thay đổi trạng thái; tải lại rồi thử lại.');
      }

      request.resolutionNote = dto.resolutionNote.trim();
      request.resolvedAt = new Date();
      request.status = SupportRequestStatus.RESOLVED;
      request.modifiedBy = actor.id;
      request.modifiedDate = new Date();

      const saved = await manager.getRepository(SupportRequest).save(request);
      await this.audit(manager, saved, actor, SupportRequestEvent.RESOLVED, {
        resolutionNote: saved.resolutionNote,
      });
      return this.toResponse(saved);
    });
  }

  async reject(
    id: string,
    dto: RejectSupportRequestDto,
    actor: AuthenticatedUser,
  ): Promise<SupportRequestResponseDto> {
    if (actor.role !== UserRole.COORDINATOR) {
      throw new ForbiddenException('Chỉ điều phối mới được từ chối nghiệm thu.');
    }
    return this.dataSource.transaction(async (manager) => {
      const request = await this.getLockedRequest(id, manager);
      if (!request) {
        throw new NotFoundException('Không tìm thấy phiếu hỗ trợ.');
      }
      if (request.status !== SupportRequestStatus.RESOLVED) {
        throw new ConflictException('Phiếu đã thay đổi trạng thái; tải lại rồi thử lại.');
      }

      const reason = dto.reason.trim();
      request.status = SupportRequestStatus.IN_PROGRESS;
      request.resolvedAt = null;
      request.resolutionNote = `[Yêu cầu làm lại]: ${reason}`;
      request.modifiedBy = actor.id;
      request.modifiedDate = new Date();

      const saved = await manager.getRepository(SupportRequest).save(request);
      await this.audit(manager, saved, actor, SupportRequestEvent.REJECTED, { reason });
      return this.toResponse(saved);
    });
  }

  async remove(id: string, actor: AuthenticatedUser): Promise<{ id: string; deleted: true }> {
    if (actor.role !== UserRole.COORDINATOR) {
      throw new ForbiddenException('Chỉ điều phối mới được xóa phiếu.');
    }
    return this.dataSource.transaction(async (manager) => {
      const request = await this.getAccessibleRequest(id, actor, manager);
      request.deletedFlag = true;
      request.modifiedBy = actor.id;
      request.modifiedDate = new Date();
      const saved = await manager.getRepository(SupportRequest).save(request);
      await this.audit(manager, saved, actor, SupportRequestEvent.DELETED);
      return { id: saved.id, deleted: true };
    });
  }

  private createCode(now: Date): string {
    const timestamp = now.toISOString().slice(0, 19).replace(/\D/g, '');
    const suffix = randomBytes(2).toString('hex').toUpperCase();
    return `SR-${timestamp}-${suffix}`;
  }

  private isCodeConflict(error: unknown): boolean {
    if (!(error instanceof QueryFailedError)) return false;
    const driverError = error.driverError as { code?: string; constraint?: string };
    return driverError.code === '23505' && Boolean(driverError.constraint?.includes('support_requests_code'));
  }

  private async getAccessibleRequest(
    id: string,
    actor: AuthenticatedUser,
    manager?: EntityManager,
  ): Promise<SupportRequest> {
    const request = manager
      ? await this.getLockedRequest(id, manager)
      : await this.provider.findById(id);
    if (!request) throw new NotFoundException('Không tìm thấy phiếu hỗ trợ.');
    if (actor.role === UserRole.REQUESTER && request.requesterId !== actor.id) {
      throw new NotFoundException('Không tìm thấy phiếu hỗ trợ.');
    }
    if (actor.role === UserRole.EXECUTOR && request.assigneeId !== actor.id) {
      throw new NotFoundException('Không tìm thấy phiếu hỗ trợ.');
    }
    return request;
  }

  private async getLockedRequest(id: string, manager: EntityManager): Promise<SupportRequest> {
    const request = await manager.getRepository(SupportRequest)
      .createQueryBuilder('request')
      .setLock('pessimistic_write')
      .where('request.id = :id', { id })
      .andWhere('request.deleted_flag = false')
      .getOne();
    if (!request) throw new NotFoundException('Không tìm thấy phiếu hỗ trợ.');
    return request;
  }

  private ensureNotClosed(request: SupportRequest): void {
    if (request.status === SupportRequestStatus.CLOSED) {
      throw new ConflictException('Phiếu đã đóng.');
    }
  }

  private async audit(
    manager: EntityManager,
    request: SupportRequest,
    actor: AuthenticatedUser,
    event: SupportRequestEvent,
    metadata: Record<string, unknown> = {},
  ): Promise<void> {
    const now = new Date();
    const auditRepository = manager.getRepository(AuditLog);
    const log = auditRepository.create({
      actorType: 'user',
      actorId: actor.id,
      event,
      resourceId: request.id,
      metadata,
      createdBy: actor.id,
      createdDate: now,
      modifiedBy: null,
      modifiedDate: null,
      deletedFlag: false,
    });
    await auditRepository.save(log);
  }

  private toResponse(request: SupportRequest): SupportRequestResponseDto {
    return {
      id: request.id,
      code: request.code,
      title: request.title,
      description: request.description,
      category: request.category,
      priority: request.priority,
      status: request.status,
      requesterId: request.requesterId,
      departmentId: request.departmentId,
      assigneeId: request.assigneeId,
      closedAt: request.closedAt,
      resolutionNote: request.resolutionNote,
      resolvedAt: request.resolvedAt,
      closeReason: request.closeReason,
      createdAt: request.createdDate,
      modifiedAt: request.modifiedDate,
    };
  }
}
