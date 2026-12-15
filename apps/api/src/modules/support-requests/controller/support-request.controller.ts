import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { AuthenticatedUser } from '../../auth/auth.types';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { Roles } from '../../auth/decorators/roles.decorator';
import { UserRole } from '../../auth/constants/enums/user-role.enum';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { AssignSupportRequestDto } from '../dto/request/assign-support-request.dto';
import { CloseSupportRequestDto } from '../dto/request/close-support-request.dto';
import { CreateSupportRequestDto } from '../dto/request/create-support-request.dto';
import { ListSupportRequestsQuery } from '../dto/query/list-support-requests.query';
import { ResolveSupportRequestDto } from '../dto/request/resolve-support-request.dto';
import { RejectSupportRequestDto } from '../dto/request/reject-support-request.dto';
import { SupportRequestResponseDto } from '../dto/response/support-request-response.dto';
import { UpdateSupportRequestDto } from '../dto/request/update-support-request.dto';
import { SupportRequestService } from '../service/support-request.service';

@ApiTags('support-requests')
@ApiBearerAuth()
@Controller('support-requests')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.REQUESTER, UserRole.EXECUTOR, UserRole.COORDINATOR)
export class SupportRequestController {
  constructor(private readonly service: SupportRequestService) {}

  @Post()
  @ApiCreatedResponse({ type: SupportRequestResponseDto })
  create(@Body() dto: CreateSupportRequestDto, @CurrentUser() actor: AuthenticatedUser) {
    return this.service.create(dto, actor);
  }

  @Get()
  @ApiOkResponse()
  findAll(@Query() filter: ListSupportRequestsQuery, @CurrentUser() actor: AuthenticatedUser) {
    return this.service.findAll(filter, actor);
  }

  @Get(':id')
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: SupportRequestResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() actor: AuthenticatedUser) {
    return this.service.findOne(id, actor);
  }

  @Patch(':id')
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: SupportRequestResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSupportRequestDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.service.update(id, dto, actor);
  }

  @Patch(':id/assignee')
  @Roles(UserRole.COORDINATOR)
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: SupportRequestResponseDto })
  assign(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AssignSupportRequestDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.service.assign(id, dto, actor);
  }

  @Patch(':id/resolve')
  @Roles(UserRole.EXECUTOR)
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: SupportRequestResponseDto })
  resolve(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ResolveSupportRequestDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.service.resolve(id, dto, actor);
  }

  @Patch(':id/reject')
  @Roles(UserRole.COORDINATOR)
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: SupportRequestResponseDto })
  reject(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RejectSupportRequestDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.service.reject(id, dto, actor);
  }

  @Patch(':id/close')
  @Roles(UserRole.COORDINATOR)
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: SupportRequestResponseDto })
  close(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CloseSupportRequestDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.service.close(id, dto, actor);
  }

  @Delete(':id')
  @Roles(UserRole.COORDINATOR)
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse()
  remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() actor: AuthenticatedUser) {
    return this.service.remove(id, actor);
  }
}