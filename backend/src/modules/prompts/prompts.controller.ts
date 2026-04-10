import { Controller, Post, Get, Param, Body } from '@nestjs/common';
import { PromptsService } from './prompts.service';
import { CreatePromptDto } from './dto/create-prompt.dto';

@Controller('api/prompts')
export class PromptsController {
  constructor(private promptsService: PromptsService) {}

  @Post()
  create(@Body() dto: CreatePromptDto) {
    return this.promptsService.create(dto);
  }

  @Get(':id')
  findById(@Param('id') id: string) {
    return this.promptsService.findById(id);
  }

  @Get(':id/status')
  getStatus(@Param('id') id: string) {
    return this.promptsService.getStatus(id);
  }

  @Get('session/:sessionId')
  findBySession(@Param('sessionId') sessionId: string) {
    return this.promptsService.findBySession(sessionId);
  }
}
