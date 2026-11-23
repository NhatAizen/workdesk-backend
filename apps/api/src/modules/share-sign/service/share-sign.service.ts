import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { createHash, createHmac, randomBytes } from 'node:crypto';
import { Request, Response } from 'express';
import { AuthenticatedUser } from '../../auth/auth.types';
import { UserRole } from '../../auth/constants/enums/user-role.enum';
import { AcceptanceStatus } from '../../acceptances/constants/acceptance-status.enum';
import {
  Acceptance,
  AuditLog,
  AcceptanceItem,
  ShareLink,
  ShareSession,
} from '../../../database/entities';
import { CreateShareLinkDto } from '../dtos/create-share-link.dto';
import { RedeemShareLinkDto } from '../dtos/redeem-share-link.dto';
import { SubmitShareDecisionDto } from '../dtos/submit-share-decision.dto';
import { ShareSignProvider } from '../provider/share-sign.provider';
import { ShareLinkScope } from '../dtos/share-link-scope.enum';

@Injectable()
export class ShareSignService {
  constructor(private readonly provider: ShareSignProvider) {}

  async createLink(dto: CreateShareLinkDto, actor: AuthenticatedUser) {
    if (actor.role !== UserRole.COORDINATOR) {
      throw new ForbiddenException('Chỉ điều phối mới được chia sẻ biên bản.');
    }
    const acceptance = await this.provider.findAcceptance(dto.acceptanceId);
    if (!acceptance) {
      throw new NotFoundException('Không tìm thấy biên bản.');
    }
    if (
      acceptance.deletedFlag ||
      !acceptance.contentHash ||
      ![
        AcceptanceStatus.ISSUED,
        AcceptanceStatus.PENDING_CONFIRMATION,
      ].includes(acceptance.status as AcceptanceStatus)
    ) {
      throw new BadRequestException('Chỉ chia sẻ biên bản đã phát hành.');
    }

    const token = randomBytes(32).toString('base64url');
    const expiryHours = dto.expiryHours ?? 72;
    const link = this.provider.createLink({
      acceptanceId: acceptance.id,
      version: acceptance.version,
      recipientEmail: dto.recipientEmail.trim().toLowerCase(),
      tokenHash: this.hashToken(token),
      expiresAt: new Date(Date.now() + expiryHours * 60 * 60 * 1000),
      redeemedAt: null,
      revokedAt: null,
      scope: dto.scope ?? ShareLinkScope.VIEW_AND_SIGN,
      createdBy: actor.id,
      createdDate: new Date(),
      modifiedBy: null,
      modifiedDate: null,
      deletedFlag: false,
    });
    const saved = await this.provider.saveLink(link);
    await this.audit(saved.id, actor.id, 'SHARE_LINK_CREATED', {
      acceptanceId: acceptance.id,
      version: acceptance.version,
      recipientEmail: saved.recipientEmail,
      expiresAt: saved.expiresAt,
      scope: saved.scope,
    });
    return {
      id: saved.id,
      acceptanceId: saved.acceptanceId,
      version: saved.version,
      recipientEmail: saved.recipientEmail,
      expiresAt: saved.expiresAt,
      token,
    };
  }

  async revokeLink(linkId: string, actor: AuthenticatedUser) {
    if (actor.role !== UserRole.COORDINATOR) {
      throw new ForbiddenException('Chỉ điều phối mới được thu hồi link.');
    }
    const link = await this.provider.findLink(linkId);
    if (!link) {
      throw new NotFoundException('Không tìm thấy share link.');
    }
    if (link.revokedAt) {
      throw new ConflictException('Share link đã được thu hồi.');
    }
    link.revokedAt = new Date();
    link.modifiedBy = actor.id;
    link.modifiedDate = new Date();
    const saved = await this.provider.saveLink(link);
    await this.audit(saved.id, actor.id, 'SHARE_LINK_REVOKED', {
      acceptanceId: saved.acceptanceId,
    });
    return { id: saved.id, revokedAt: saved.revokedAt };
  }

  async redeem(dto: RedeemShareLinkDto, response: Response) {
    const tokenHash = this.hashToken(dto.token);
    const now = new Date();
    const result = await this.provider.manager.transaction(async (manager) => {
      const linkRepository = manager.getRepository(ShareLink);
      const sessionRepository = manager.getRepository(ShareSession);
      const acceptanceRepository = manager.getRepository(Acceptance);

      const link = await linkRepository
        .createQueryBuilder('link')
        .setLock('pessimistic_write')
        .where('link.tokenHash = :tokenHash', { tokenHash })
        .andWhere('link.deletedFlag = false')
        .getOne();
      if (!link) {
        throw new UnauthorizedException('Link chia sẻ không hợp lệ.');
      }
      if (link.revokedAt) {
        throw new ConflictException('Link đã bị thu hồi.');
      }
      if (link.redeemedAt) {
        throw new ConflictException('Link đã được kích hoạt.');
      }
      if (link.expiresAt <= now) {
        throw new ConflictException('Link đã hết hạn.');
      }
      const acceptance = await acceptanceRepository
        .createQueryBuilder('acceptance')
        .setLock('pessimistic_read')
        .where('acceptance.id = :id', { id: link.acceptanceId })
        .andWhere('acceptance.deletedFlag = false')
        .getOne();
      if (!acceptance) {
        throw new ConflictException('Biên bản không còn hợp lệ.');
      }
      if (acceptance.version !== link.version) {
        throw new ConflictException('Link không thuộc phiên bản biên bản hiện tại.');
      }
      if (
        ![
          AcceptanceStatus.ISSUED,
          AcceptanceStatus.PENDING_CONFIRMATION,
        ].includes(acceptance.status as AcceptanceStatus)
      ) {
        throw new ConflictException('Biên bản không còn ở trạng thái chờ xác nhận.');
      }
      if (!acceptance.contentHash) {
        throw new ConflictException('Biên bản chưa được phát hành.');
      }

      link.redeemedAt = now;
      link.modifiedDate = now;
      await linkRepository.save(link);

      const sessionToken = randomBytes(32).toString('base64url');
      const sessionHash = this.hashSession(sessionToken);
      const session = sessionRepository.create({
        shareLinkId: link.id,
        sessionHash,
        expiresAt: new Date(now.getTime() + 24 * 60 * 60 * 1000),
        usedAt: null,
        createdBy: 'share-session',
        createdDate: now,
        modifiedBy: null,
        modifiedDate: null,
        deletedFlag: false,
      });
      await sessionRepository.save(session);

      const auditRepository = manager.getRepository(AuditLog);
      await auditRepository.save(auditRepository.create({
        actorType: 'public',
        actorId: null,
        event: 'SHARE_LINK_REDEEMED',
        resourceId: link.acceptanceId,
        metadata: { shareLinkId: link.id, version: link.version },
        createdBy: 'share-session',
        createdDate: now,
        modifiedBy: null,
        modifiedDate: null,
        deletedFlag: false,
      }));
      return { link, session, sessionToken };
    });

    response.cookie('workdesk_share_session', result.sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      expires: result.session.expiresAt,
      path: '/api/public',
    });
    return {
      shareLinkId: result.link.id,
      acceptanceId: result.link.acceptanceId,
      version: result.link.version,
      expiresAt: result.session.expiresAt,
      scope: result.link.scope,
    };
  }

  async getAcceptance(request: Request) {
    const session = await this.resolveSession(request);
    const link = await this.provider.findLink(session.shareLinkId);
    if (!link) {
      throw new UnauthorizedException('Phiên chia sẻ không hợp lệ.');
    }
    this.ensureLinkUsable(link);
    const acceptance = await this.provider.findAcceptance(link.acceptanceId);
    if (!acceptance) {
      throw new NotFoundException('Không tìm thấy biên bản.');
    }
    this.ensureAcceptanceUsable(acceptance, link);
    const existingDecision = await this.provider.findDecisionByLink(link.id);
    if (existingDecision) {
      throw new ConflictException('Biên bản đã có quyết định xác nhận.');
    }
    const items = await this.provider.findItems(acceptance.id);
    await this.audit(acceptance.id, null, 'ACCEPTANCE_VIEWED', {
      shareLinkId: link.id,
      version: acceptance.version,
    });
    return this.toPublicAcceptance(acceptance, items, link.scope);
  }

  async submitDecision(dto: SubmitShareDecisionDto, request: Request) {
    const session = await this.resolveSession(request);
    const link = await this.provider.findLink(session.shareLinkId);
    if (!link) {
      throw new UnauthorizedException('Phiên chia sẻ không hợp lệ.');
    }
    this.ensureLinkUsable(link);
    const existing = await this.provider.findDecisionByLink(link.id);
    if (existing) {
      throw new ConflictException('Phiên ký đã ghi nhận quyết định.');
    }

    const acceptance = await this.provider.findAcceptance(link.acceptanceId);
    if (!acceptance) {
      throw new NotFoundException('Không tìm thấy biên bản.');
    }
    this.ensureAcceptanceUsable(acceptance, link);
    if (link.scope === ShareLinkScope.VIEW_ONLY) {
      throw new ForbiddenException('Link này chỉ có phạm vi xem.');
    }
    const decision = this.provider.createDecision({
      acceptanceId: acceptance.id,
      shareLinkId: link.id,
      name: dto.name.trim(),
      decision: dto.decision,
      comment: dto.comment?.trim() || null,
      signatureFileId: null,
      decidedAt: new Date(),
      createdBy: dto.name.trim(),
      createdDate: new Date(),
      modifiedBy: null,
      modifiedDate: null,
      deletedFlag: false,
    });
    const saved = await this.provider.saveDecision(decision);
    acceptance.status =
      dto.decision === 'Chấp nhận nghiệm thu'
        ? AcceptanceStatus.ACCEPTED
        : AcceptanceStatus.REJECTED;
    acceptance.signedAt = saved.decidedAt;
    acceptance.modifiedBy = dto.name.trim();
    acceptance.modifiedDate = saved.decidedAt;
    await this.provider.manager.getRepository(Acceptance).save(acceptance);
    await this.audit(acceptance.id, null, 'ACCEPTANCE_DECISION_RECORDED', {
      shareLinkId: link.id,
      name: dto.name.trim(),
      decision: dto.decision,
      version: acceptance.version,
    });
    return {
      id: saved.id,
      acceptanceId: acceptance.id,
      version: acceptance.version,
      name: saved.name,
      decision: saved.decision,
      comment: saved.comment,
      decidedAt: saved.decidedAt,
    };
  }

  private async resolveSession(request: Request): Promise<ShareSession> {
    const sessionToken =
      request.cookies?.workdesk_share_session ??
      (request.headers.cookie
        ? this.readCookie(request.headers.cookie, 'workdesk_share_session')
        : undefined);
    if (!sessionToken) {
      throw new UnauthorizedException('Thiếu phiên chia sẻ.');
    }
    const session = await this.provider.findSessionByHash(this.hashSession(sessionToken));
    if (!session) {
      throw new UnauthorizedException('Phiên chia sẻ không hợp lệ.');
    }
    if (session.deletedFlag || session.expiresAt <= new Date()) {
      throw new UnauthorizedException('Phiên chia sẻ đã hết hạn.');
    }
    return session;
  }

  private ensureLinkUsable(link: ShareLink): void {
    if (link.revokedAt) {
      throw new ConflictException('Link đã bị thu hồi.');
    }
    if (!link.redeemedAt) {
      throw new UnauthorizedException('Link chưa được kích hoạt.');
    }
    if (link.expiresAt <= new Date()) {
      throw new ConflictException('Link đã hết hạn.');
    }
  }

  private ensureAcceptanceUsable(acceptance: Acceptance, link: ShareLink): void {
    if (acceptance.deletedFlag) {
      throw new ConflictException('Biên bản đã bị vô hiệu.');
    }
    if (acceptance.version !== link.version) {
      throw new ConflictException('Biên bản không còn đúng phiên bản được chia sẻ.');
    }
    if (!acceptance.contentHash) {
      throw new ConflictException('Biên bản chưa được phát hành.');
    }
    if (
      ![
        AcceptanceStatus.ISSUED,
        AcceptanceStatus.PENDING_CONFIRMATION,
      ].includes(acceptance.status as AcceptanceStatus)
    ) {
      throw new ConflictException('Biên bản không còn ở trạng thái có thể xác nhận.');
    }
  }

  private readCookie(header: string, name: string): string | undefined {
    return header.split(';').map((item) => item.trim()).find((item) => item.startsWith(`${name}=`))
      ?.slice(name.length + 1);
  }

  private hashToken(token: string): string {
    const secret = process.env.SHARE_TOKEN_SECRET || process.env.JWT_SECRET;
    if (!secret) {
      throw new Error('SHARE_TOKEN_SECRET hoặc JWT_SECRET phải được cấu hình.');
    }
    return createHmac('sha256', secret).update(token).digest('hex');
  }

  private hashSession(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private async audit(
    resourceId: string,
    actorId: string | null,
    event: string,
    metadata: Record<string, unknown>,
  ) {
    const log = this.provider.createAudit({
      actorType: actorId ? 'user' : 'public',
      actorId,
      event,
      resourceId,
      metadata,
      createdBy: actorId ?? 'public',
      createdDate: new Date(),
      modifiedBy: null,
      modifiedDate: null,
      deletedFlag: false,
    });
    await this.provider.saveAudit(log);
  }

  private toPublicAcceptance(
    acceptance: Acceptance,
    items: AcceptanceItem[],
    scope: string,
  ) {
    return {
      id: acceptance.id,
      code: acceptance.code,
      version: acceptance.version,
      status: acceptance.status,
      title: acceptance.title,
      acceptanceDate: acceptance.acceptanceDate,
      acceptanceNumber: acceptance.acceptanceNumber,
      partyA: acceptance.partyA,
      partyB: acceptance.partyB,
      conclusion: acceptance.conclusion,
      opinion: acceptance.opinion,
      contentHash: acceptance.contentHash,
      scope,
      items: items.map((item) => ({
        sourceTaskId: item.sourceTaskId,
        functionName: item.functionName,
        description: item.description,
      })),
    };
  }
}
