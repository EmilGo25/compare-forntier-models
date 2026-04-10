import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { BullModule } from '@nestjs/bullmq';
import { PrismaModule } from './prisma/prisma.module';
import { PromptsModule } from './modules/prompts/prompts.module';
import { ModelsModule } from './modules/models/models.module';
import { ResponsesModule } from './modules/responses/responses.module';
import { EvaluationsModule } from './modules/evaluations/evaluations.module';
import { AdminModule } from './modules/admin/admin.module';
import { CategoriesModule } from './modules/categories/categories.module';
import { JobsModule } from './modules/jobs/jobs.module';
import { RouterModule } from './modules/router/router.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    BullModule.forRoot({
      connection: {
        host: process.env.REDIS_URL
          ? new URL(process.env.REDIS_URL).hostname
          : 'localhost',
        port: process.env.REDIS_URL
          ? parseInt(new URL(process.env.REDIS_URL).port || '6379')
          : 6379,
      },
    }),
    PrismaModule,
    PromptsModule,
    ModelsModule,
    ResponsesModule,
    EvaluationsModule,
    AdminModule,
    CategoriesModule,
    JobsModule,
    RouterModule,
  ],
})
export class AppModule {}
