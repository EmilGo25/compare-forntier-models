import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { PromptsController } from './prompts.controller';
import { PromptsService } from './prompts.service';
import { CategoriesModule } from '../categories/categories.module';

@Module({
  imports: [CategoriesModule, BullModule.registerQueue({ name: 'model-runs' })],
  controllers: [PromptsController],
  providers: [PromptsService],
  exports: [PromptsService],
})
export class PromptsModule {}
