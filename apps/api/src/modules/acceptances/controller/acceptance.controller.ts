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
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { Roles } from '../../auth/decorators/roles.decorator';
import { UserRole } from '../../auth/constants/enums/user-role.enum';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { AuthenticatedUser } from '../../auth/auth.types';
import { AcceptanceService } from '../service/acceptance.service';
import { ListAcceptancesQuery } from '../dtos/query/list-acceptances.query';
import { CreateAcceptanceFromTasksDto } from '../dtos/request/create-acceptance-from-tasks.dto';
import { UpdateAcceptanceDto } from '../dtos/request/update-acceptance.dto';
import { AcceptanceResponseDto } from '../dtos/response/acceptance-response.dto';
import { ApiBearerAuth, ApiCreatedResponse, ApiOkResponse, ApiParam, ApiTags } from '@nestjs/swagger';

@ApiTags('acceptances')
@ApiBearerAuth()
@Controller('acceptances')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.REQUESTER, UserRole.EXECUTOR, UserRole.COORDINATOR)
export class AcceptanceController {
  constructor(private readonly service: AcceptanceService) {}

  @Post('from-tasks')
  @Roles(UserRole.COORDINATOR)
  @ApiCreatedResponse({ type: AcceptanceResponseDto })
  createFromTasks(
    @Body() dto: CreateAcceptanceFromTasksDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.service.createFromTasks(dto, actor);
  }

  @Get()
  @ApiOkResponse()
  findAll(
    @Query() filter: ListAcceptancesQuery,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.service.findAll(filter, actor);
  }

  @Get(':id')
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: AcceptanceResponseDto })
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.service.findOne(id, actor);
  }

  @Patch(':id')
  @Roles(UserRole.COORDINATOR)
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: AcceptanceResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAcceptanceDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.service.update(id, dto, actor);
  }

  @Post(':id/issue')
  @Roles(UserRole.COORDINATOR)
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: AcceptanceResponseDto })
  issue(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.service.issue(id, actor);
  }

  @Get(':id/preview')
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse()
  preview(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.service.preview(id, actor);
  }

  @Delete(':id')
  @Roles(UserRole.COORDINATOR)
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse()
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.service.remove(id, actor);
  }

  @Get(':id/pdf')
  async generatePdf(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<StreamableFile> {
    const pdf = await this.service.generatePdf(id, actor);
    return new StreamableFile(pdf, {
      type: 'application/pdf',
      disposition: `attachment; filename="acceptance-${id}.pdf"`,
    });
  }
}
