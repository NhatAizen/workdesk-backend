import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  Acceptance,
  AcceptanceDecision,
  AcceptanceItem,
  AuditLog,
  ShareLink,
  ShareSession,
} from '../../../database/entities';

@Injectable()
export class ShareSignProvider {
  constructor(
    @InjectRepository(ShareLink)
    private readonly linkRepository: Repository<ShareLink>,
    @InjectRepository(ShareSession)
    private readonly sessionRepository: Repository<ShareSession>,
    @InjectRepository(AcceptanceDecision)
    private readonly decisionRepository: Repository<AcceptanceDecision>,
    @InjectRepository(Acceptance)
    private readonly acceptanceRepository: Repository<Acceptance>,
    @InjectRepository(AcceptanceItem)
    private readonly itemRepository: Repository<AcceptanceItem>,
    @InjectRepository(AuditLog)
    private readonly auditRepository: Repository<AuditLog>,
  ) {}

  get manager() {
    return this.linkRepository.manager;
  }

  findAcceptance(id: string): Promise<Acceptance | null> {
    return this.acceptanceRepository.findOne({ where: { id, deletedFlag: false } });
  }

  findItems(acceptanceId: string): Promise<AcceptanceItem[]> {
    return this.itemRepository.find({
      where: { acceptanceId, deletedFlag: false },
      order: { createdDate: 'ASC' },
    });
  }

  findLinkByTokenHash(tokenHash: string): Promise<ShareLink | null> {
    return this.linkRepository.findOne({ where: { tokenHash, deletedFlag: false } });
  }

  findLink(id: string): Promise<ShareLink | null> {
    return this.linkRepository.findOne({ where: { id, deletedFlag: false } });
  }

  findSessionByHash(sessionHash: string): Promise<ShareSession | null> {
    return this.sessionRepository.findOne({ where: { sessionHash, deletedFlag: false } });
  }

  findDecisionByLink(linkId: string): Promise<AcceptanceDecision | null> {
    return this.decisionRepository.findOne({ where: { shareLinkId: linkId, deletedFlag: false } });
  }

  createLink(data: Partial<ShareLink>): ShareLink {
    return this.linkRepository.create(data);
  }

  saveLink(link: ShareLink): Promise<ShareLink> {
    return this.linkRepository.save(link);
  }

  createSession(data: Partial<ShareSession>): ShareSession {
    return this.sessionRepository.create(data);
  }

  saveSession(session: ShareSession): Promise<ShareSession> {
    return this.sessionRepository.save(session);
  }

  createDecision(data: Partial<AcceptanceDecision>): AcceptanceDecision {
    return this.decisionRepository.create(data);
  }

  saveDecision(decision: AcceptanceDecision): Promise<AcceptanceDecision> {
    return this.decisionRepository.save(decision);
  }

  createAudit(data: Partial<AuditLog>): AuditLog {
    return this.auditRepository.create(data);
  }

  saveAudit(log: AuditLog): Promise<AuditLog> {
    return this.auditRepository.save(log);
  }
}
