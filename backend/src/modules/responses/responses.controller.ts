import { Controller, Get, Param } from '@nestjs/common';
import { ResponsesService } from './responses.service';

@Controller('api/responses')
export class ResponsesController {
  constructor(private responsesService: ResponsesService) {}

  @Get('blind/:promptId')
  getBlindResponses(@Param('promptId') promptId: string) {
    return this.responsesService.getBlindResponses(promptId);
  }
}
