import { Controller, Post, Get, Param, Body } from '@nestjs/common';
import { EvaluationsService } from './evaluations.service';
import { CreateEvaluationDto } from './dto/create-evaluation.dto';

@Controller('api/evaluations')
export class EvaluationsController {
  constructor(private evaluationsService: EvaluationsService) {}

  @Post()
  create(@Body() dto: CreateEvaluationDto) {
    return this.evaluationsService.create(dto);
  }

  @Get(':blindPresentationId')
  findByPresentation(
    @Param('blindPresentationId') blindPresentationId: string,
  ) {
    return this.evaluationsService.findByPresentation(blindPresentationId);
  }
}
