import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
  ParseFilePipe,
  MaxFileSizeValidator,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { createReadStream } from 'node:fs';
import { resolve } from 'node:path';
import { AuthenticatedUser } from '../../auth/auth.types';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { Roles } from '../../auth/decorators/roles.decorator';
import { UserRole } from '../../auth/constants/enums/user-role.enum';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { CreateSupportRequestDto } from '../dtos/request/create-support-request.dto';
import { UpdateSupportRequestDto } from '../dtos/request/update-support-request.dto';
import { UpdateSupportRequestStatusDto } from '../dtos/request/update-support-request-status.dto';
import { ListSupportRequestsQuery } from '../dtos/query/list-support-requests.query';
import { SupportRequestService } from '../service/support-request.service';
import { AssignSupportRequestDto } from '../dtos/request/assign-support-request.dto';
import { CloseSupportRequestDto } from '../dtos/request/close-support-request.dto';

@Controller('support-requests')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.REQUESTER, UserRole.EXECUTOR, UserRole.COORDINATOR)
export class SupportRequestController {
  constructor(private readonly service: SupportRequestService) {}

  @Post()
  create(
    @Body() dto: CreateSupportRequestDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.service.create(dto, actor);
  }

  @Get()
  findAll(
    @Query() query: ListSupportRequestsQuery,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.service.findAll(query, actor);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @CurrentUser() actor: AuthenticatedUser) {
    return this.service.findOne(id, actor);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateSupportRequestDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.service.update(id, dto, actor);
  }

  @Patch(':id/status')
  @Roles(UserRole.EXECUTOR, UserRole.COORDINATOR)
  updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateSupportRequestStatusDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.service.updateStatus(id, dto, actor);
  }

  @Post(':id/close')
  @Roles(UserRole.EXECUTOR, UserRole.COORDINATOR)
  close(
    @Param('id') id: string,
    @Body() dto: CloseSupportRequestDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.service.close(id, dto, actor);
  }

  @Post(':id/assignee')
  @Roles(UserRole.COORDINATOR)
  assign(
    @Param('id') id: string,
    @Body() dto: AssignSupportRequestDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.service.assign(id, dto, actor);
  }

  @Get(':id/history')
  getHistory(
    @Param('id') id: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.service.getHistory(id, actor);
  }

  @Get(':id/attachments')
  listAttachments(
    @Param('id') id: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.service.listAttachments(id, actor);
  }

  @Post(':id/attachments')
  @UseInterceptors(FileInterceptor('file'))
  uploadAttachment(
    @Param('id') id: string,
    @UploadedFile(
      new ParseFilePipe({
        validators: [new MaxFileSizeValidator({ maxSize: 10 * 1024 * 1024 })],
      }),
    )
    file: Express.Multer.File,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.service.uploadAttachment(id, file, actor);
  }

  @Get(':id/attachments/:attachmentId')
  async downloadAttachment(
    @Param('id') id: string,
    @Param('attachmentId') attachmentId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<StreamableFile> {
    const attachment = await this.service.findAttachment(id, attachmentId, actor);
    const storageDir = resolve(process.env.PRIVATE_UPLOAD_DIR ?? 'storage/support-requests');
    const safeName = attachment.fileName
      .normalize('NFKC')
      .replace(/[<>:"/\\|?*\u0000-\u001F]/g, '_')
      .replace(/[^\x20-\x7E]/g, '_')
      .replace(/^\.+/, '')
      .trim()
      .slice(0, 255) || 'attachment';
    const encodedName = encodeURIComponent(safeName).replace(/['()]/g, escape);
    return new StreamableFile(createReadStream(resolve(storageDir, attachment.storageKey)), {
      type: attachment.mime,
      disposition: `attachment; filename="${safeName.replace(/["\\]/g, '_')}"; filename*=UTF-8''${encodedName}`,
    });
  }

  @Delete(':id/attachments/:attachmentId')
  @Roles(UserRole.COORDINATOR)
  deleteAttachment(
    @Param('id') id: string,
    @Param('attachmentId') attachmentId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.service.deleteAttachment(id, attachmentId, actor);
  }
}
