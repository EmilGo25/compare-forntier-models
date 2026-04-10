import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ModelRunProcessor } from './model-run.processor';
import { ProvidersModule } from '../../providers/providers.module';

@Module({
  imports: [
    BullModule.registerQueue({ name: 'model-runs' }),
    ProvidersModule,
  ],
  providers: [ModelRunProcessor],
})
export class JobsModule {}
