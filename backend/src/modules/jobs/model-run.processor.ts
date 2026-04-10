import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { PrismaService } from '../../prisma/prisma.service';
import { ProviderRegistry } from '../../providers/provider-registry';
import { ANONYMOUS_LABELS, COMPARISON_PAIR_SIZE } from '../../common/constants';

@Processor('model-runs')
export class ModelRunProcessor extends WorkerHost {
  private readonly logger = new Logger(ModelRunProcessor.name);

  constructor(
    private prisma: PrismaService,
    private providerRegistry: ProviderRegistry,
  ) {
    super();
  }

  async process(job: Job<{ promptId: string }>) {
    const { promptId } = job.data;
    this.logger.log(`Processing fan-out for prompt ${promptId}`);

    const prompt = await this.prisma.prompt.findUnique({
      where: { id: promptId },
    });
    if (!prompt) {
      this.logger.error(`Prompt ${promptId} not found`);
      return;
    }

    const hasImage = !!prompt.imageBase64;

    // Get eligible models — if prompt has an image, only use vision-capable models
    const models = await this.prisma.model.findMany({
      where: {
        isActive: true,
        ...(hasImage ? { supportsVision: true } : {}),
      },
    });

    if (models.length === 0) {
      this.logger.warn(
        hasImage
          ? 'No vision-capable models found for image prompt'
          : 'No active models found',
      );
      return;
    }

    // Create model run records
    const modelRuns = await Promise.all(
      models.map((model) =>
        this.prisma.modelRun.create({
          data: {
            promptId,
            modelId: model.id,
            status: 'PENDING',
          },
          include: { model: true },
        }),
      ),
    );

    // Fan out to all providers in parallel
    const generateOptions = hasImage
      ? { imageBase64: prompt.imageBase64! }
      : undefined;

    const results = await Promise.allSettled(
      modelRuns.map(async (run) => {
        const provider = this.providerRegistry.getProvider(run.model.provider);
        if (!provider || !provider.isAvailable()) {
          throw new Error(
            `Provider ${run.model.provider} not available for model ${run.model.name}`,
          );
        }

        // Mark as running
        await this.prisma.modelRun.update({
          where: { id: run.id },
          data: { status: 'RUNNING', startedAt: new Date() },
        });

        const startTime = Date.now();
        const result = await provider.generateResponse(
          prompt.content,
          run.model.name,
          generateOptions,
        );
        const latencyMs = Date.now() - startTime;

        // Save response
        await this.prisma.modelRun.update({
          where: { id: run.id },
          data: {
            status: 'COMPLETED',
            completedAt: new Date(),
            latencyMs,
            tokenUsage: result.tokenUsage ?? undefined,
          },
        });

        await this.prisma.response.create({
          data: {
            modelRunId: run.id,
            content: result.content,
          },
        });

        return { runId: run.id, success: true };
      }),
    );

    // Handle failures
    for (let i = 0; i < results.length; i++) {
      const result = results[i];
      if (result.status === 'rejected') {
        const run = modelRuns[i];
        this.logger.error(
          `Model run ${run.id} failed: ${result.reason?.message}`,
        );
        await this.prisma.modelRun.update({
          where: { id: run.id },
          data: {
            status: 'FAILED',
            completedAt: new Date(),
            error: result.reason?.message || 'Unknown error',
          },
        });
      }
    }

    // Create blind presentation from completed runs
    const completedRuns = await this.prisma.modelRun.findMany({
      where: { promptId, status: 'COMPLETED' },
    });

    if (completedRuns.length > 0) {
      // Shuffle and pick exactly 2 for head-to-head comparison
      const shuffled = [...completedRuns].sort(() => Math.random() - 0.5);
      const selected = shuffled.slice(0, COMPARISON_PAIR_SIZE);
      const mapping: Record<string, string> = {};
      selected.forEach((run, i) => {
        mapping[ANONYMOUS_LABELS[i]] = run.id;
      });

      await this.prisma.blindPresentation.create({
        data: { promptId, mapping },
      });
    }

    this.logger.log(
      `Fan-out complete for prompt ${promptId}: ${completedRuns.length}/${models.length} succeeded`,
    );
  }
}
