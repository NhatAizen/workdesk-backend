import {
  Body,
  Controller,
  Get,
  Header,
  Param,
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
import { CreateAcceptanceFromTasksDto } from '../dtos/request/create-acceptance-from-tasks.dto';
import { UpdateAcceptanceDto } from '../dtos/request/update-acceptance.dto';

@Controller('acceptances')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.REQUESTER, UserRole.EXECUTOR, UserRole.COORDINATOR)
export class AcceptanceController {
  constructor(private readonly service: AcceptanceService) {}

  @Post('from-tasks')
  @Roles(UserRole.COORDINATOR)
  createFromTasks(
    @Body() dto: CreateAcceptanceFromTasksDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.service.createFromTasks(dto, actor);
  }

  @Get()
  findAll(
    @Query('workOrderId') workOrderId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.service.findAll(workOrderId, actor);
  }

  @Get(':id')
  findOne(
    @Param('id') id: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.service.findOne(id, actor);
  }

  @Patch(':id')
  @Roles(UserRole.COORDINATOR)
  update(
    @Param('id') id: string,
    @Body() dto: UpdateAcceptanceDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.service.update(id, dto, actor);
  }

  @Post(':id/issue')
  @Roles(UserRole.COORDINATOR)
  issue(
    @Param('id') id: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.service.issue(id, actor);
  }

  @Get(':id/pdf')
  @Header('Content-Type', 'application/pdf')
  async generatePdf(
    @Param('id') id: string,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<StreamableFile> {
    const pdf = await this.service.generatePdf(id, actor);
    return new StreamableFile(pdf, {
      type: 'application/pdf',
      disposition: `attachment; filename="acceptance-${id}.pdf"`,
    });
  }
}
