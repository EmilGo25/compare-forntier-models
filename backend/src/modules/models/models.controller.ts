import { Controller, Get, Param } from '@nestjs/common';
import { ModelsService } from './models.service';

@Controller('api/models')
export class ModelsController {
  constructor(private modelsService: ModelsService) {}

  @Get()
  findAll() {
    return this.modelsService.findAll();
  }

  @Get('active')
  findActive() {
    return this.modelsService.findActive();
  }

  @Get(':id')
  findById(@Param('id') id: string) {
    return this.modelsService.findById(id);
  }
}
