import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  Res,
  UseGuards,
} from "@nestjs/common";
import { Request, Response } from "express";
import { Public } from "../../auth/decorators/public.decorator";
import { JwtAuthGuard } from "../../auth/guards/jwt-auth.guard";
import { RolesGuard } from "../../auth/guards/roles.guard";
import { Roles } from "../../auth/decorators/roles.decorator";
import { UserRole } from "../../auth/constants/enums/user-role.enum";
import { CurrentUser } from "../../auth/decorators/current-user.decorator";
import { AuthenticatedUser } from "../../auth/auth.types";
import { CreateShareLinkDto } from "../dtos/create-share-link.dto";
import { RedeemShareLinkDto } from "../dtos/redeem-share-link.dto";
import { SubmitShareDecisionDto } from "../dtos/submit-share-decision.dto";
import { ShareSignService } from "../service/share-sign.service";

@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
export class ShareSignController {
  constructor(private readonly service: ShareSignService) {}

  @Post("share-links")
  @Roles(UserRole.COORDINATOR)
  createLink(
    @Body() dto: CreateShareLinkDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.service.createLink(dto, actor);
  }

  @Post("share-links/:id/revoke")
  @Roles(UserRole.COORDINATOR)
  revokeLink(@Param("id") id: string, @CurrentUser() actor: AuthenticatedUser) {
    return this.service.revokeLink(id, actor);
  }

  @Public()
  @Post("public/share-links/redeem")
  redeem(
    @Body() dto: RedeemShareLinkDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    return this.service.redeem(dto, response);
  }

  @Public()
  @Get("public/acceptance")
  getPublicAcceptance(@Req() request: Request) {
    return this.service.getAcceptance(request);
  }

  @Public()
  @Post("public/acceptance/decision")
  submitDecision(@Body() dto: SubmitShareDecisionDto, @Req() request: Request) {
    return this.service.submitDecision(dto, request);
  }
}
