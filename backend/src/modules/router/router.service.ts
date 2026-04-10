import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ProviderRegistry } from '../../providers/provider-registry';
import { CategoriesService } from '../categories/categories.service';
import { PromptCategoryEnum } from '@prisma/client';

export interface RoutingDecision {
  category: PromptCategoryEnum;
  tags: string[];
  selectedModelId: string;
  selectedModelName: string;
  reason: string;
  confidence: number;
  routingTable: RoutingTableEntry[];
}

export interface RoutingTableEntry {
  category: string;
  modelId: string;
  modelName: string;
  winRate: number;
  avgScore: number;
  sampleSize: number;
}

export interface RouterResponse {
  routing: RoutingDecision;
  response: {
    content: string;
    latencyMs: number;
    tokenUsage?: {
      promptTokens: number;
      completionTokens: number;
      totalTokens: number;
    };
  };
  promptId: string;
}

@Injectable()
export class RouterService {
  private readonly logger = new Logger(RouterService.name);

  constructor(
    private prisma: PrismaService,
    private providerRegistry: ProviderRegistry,
    private categoriesService: CategoriesService,
  ) {}

  /**
   * Build the full routing table: for each category, which model performs best.
   */
  async getRoutingTable(): Promise<RoutingTableEntry[]> {
    const categories = [
      'CODING',
      'INFORMATIVE_QUESTIONS',
      'REASONING',
      'IMAGE_ANALYSIS',
      'OTHER',
    ];
    const models = await this.prisma.model.findMany({
      where: { isActive: true },
    });

    const entries: RoutingTableEntry[] = [];

    for (const cat of categories) {
      for (const model of models) {
        const stats = await this.getModelCategoryStats(
          model.id,
          cat as PromptCategoryEnum,
        );
        if (stats.sampleSize > 0) {
          entries.push({
            category: cat.toLowerCase(),
            modelId: model.id,
            modelName: model.name,
            winRate: stats.winRate,
            avgScore: stats.avgScore,
            sampleSize: stats.sampleSize,
          });
        }
      }
    }

    return entries;
  }

  /**
   * The front-layer: classify prompt, pick best model, generate response.
   */
  async route(
    content: string,
    overrideCategory?: string,
    imageBase64?: string,
  ): Promise<RouterResponse> {
    // Step 1: Classify the prompt (front model / heuristic)
    const classification = this.categoriesService.categorize(content);
    const category = overrideCategory
      ? (overrideCategory.toUpperCase() as PromptCategoryEnum)
      : classification.category;

    // Step 2: Look up the best model for this category
    const bestModel = await this.selectBestModel(category, !!imageBase64);

    const reason = bestModel.reason;
    const confidence = bestModel.confidence;

    this.logger.log(
      `Routing [${category}] -> ${bestModel.model.name} (${reason}, confidence=${confidence})`,
    );

    // Step 3: Create a session, prompt, and model run record
    const session = await this.prisma.session.create({ data: {} });
    const prompt = await this.prisma.prompt.create({
      data: {
        sessionId: session.id,
        content,
        imageBase64: imageBase64 ?? null,
        category,
        tags: classification.tags,
      },
    });

    const generateOptions = imageBase64 ? { imageBase64 } : undefined;

    const modelRun = await this.prisma.modelRun.create({
      data: {
        promptId: prompt.id,
        modelId: bestModel.model.id,
        status: 'RUNNING',
        startedAt: new Date(),
      },
    });

    // Step 4: Call the provider
    const provider = this.providerRegistry.getProvider(bestModel.model.provider);
    if (!provider || !provider.isAvailable()) {
      await this.prisma.modelRun.update({
        where: { id: modelRun.id },
        data: {
          status: 'FAILED',
          completedAt: new Date(),
          error: `Provider ${bestModel.model.provider} not available`,
        },
      });
      throw new Error(
        `Provider ${bestModel.model.provider} not available for model ${bestModel.model.name}`,
      );
    }

    const startTime = Date.now();
    try {
      const result = await provider.generateResponse(
        content,
        bestModel.model.name,
        generateOptions,
      );
      const latencyMs = Date.now() - startTime;

      // Save completed run + response
      await this.prisma.modelRun.update({
        where: { id: modelRun.id },
        data: {
          status: 'COMPLETED',
          completedAt: new Date(),
          latencyMs,
          tokenUsage: result.tokenUsage ?? undefined,
        },
      });

      await this.prisma.response.create({
        data: { modelRunId: modelRun.id, content: result.content },
      });

      // Build the routing table for the selected category
      const routingTable = await this.getCategoryLeaderboard(category);

      return {
        routing: {
          category,
          tags: classification.tags,
          selectedModelId: bestModel.model.id,
          selectedModelName: bestModel.model.name,
          reason,
          confidence,
          routingTable,
        },
        response: {
          content: result.content,
          latencyMs,
          tokenUsage: result.tokenUsage,
        },
        promptId: prompt.id,
      };
    } catch (error: any) {
      const latencyMs = Date.now() - startTime;
      await this.prisma.modelRun.update({
        where: { id: modelRun.id },
        data: {
          status: 'FAILED',
          completedAt: new Date(),
          latencyMs,
          error: error.message,
        },
      });
      throw error;
    }
  }

  /**
   * Streaming variant of route(). Yields SSE-formatted events:
   *   event: routing   — routing decision (JSON)
   *   event: token     — each text chunk
   *   event: done      — final stats (JSON)
   *   event: error     — on failure
   */
  async *routeStream(
    content: string,
    overrideCategory?: string,
  ): AsyncGenerator<string> {
    const classification = this.categoriesService.categorize(content);
    const category = overrideCategory
      ? (overrideCategory.toUpperCase() as PromptCategoryEnum)
      : classification.category;

    const bestModel = await this.selectBestModel(category);
    const routingTable = await this.getCategoryLeaderboard(category);

    // Emit routing decision immediately so the UI can render it
    yield `event: routing\ndata: ${JSON.stringify({
      category,
      tags: classification.tags,
      selectedModelId: bestModel.model.id,
      selectedModelName: bestModel.model.name,
      reason: bestModel.reason,
      confidence: bestModel.confidence,
      routingTable,
    })}\n\n`;

    const session = await this.prisma.session.create({ data: {} });
    const prompt = await this.prisma.prompt.create({
      data: {
        sessionId: session.id,
        content,
        category,
        tags: classification.tags,
      },
    });

    const modelRun = await this.prisma.modelRun.create({
      data: {
        promptId: prompt.id,
        modelId: bestModel.model.id,
        status: 'RUNNING',
        startedAt: new Date(),
      },
    });

    const provider = this.providerRegistry.getProvider(bestModel.model.provider);
    if (!provider || !provider.isAvailable()) {
      await this.prisma.modelRun.update({
        where: { id: modelRun.id },
        data: { status: 'FAILED', completedAt: new Date(), error: 'Provider not available' },
      });
      yield `event: error\ndata: ${JSON.stringify({ message: 'Provider not available' })}\n\n`;
      return;
    }

    // Stream tokens if provider supports it, else fall back to non-stream
    const startTime = Date.now();
    let fullContent = '';

    if (provider.generateStream) {
      try {
        for await (const chunk of provider.generateStream(content, bestModel.model.name)) {
          if (chunk.token) {
            fullContent += chunk.token;
            yield `event: token\ndata: ${JSON.stringify({ token: chunk.token })}\n\n`;
          }

          if (chunk.done) {
            const latencyMs = Date.now() - startTime;
            await this.prisma.modelRun.update({
              where: { id: modelRun.id },
              data: {
                status: 'COMPLETED',
                completedAt: new Date(),
                latencyMs,
                tokenUsage: chunk.tokenUsage ?? undefined,
              },
            });
            await this.prisma.response.create({
              data: { modelRunId: modelRun.id, content: fullContent },
            });
            yield `event: done\ndata: ${JSON.stringify({
              promptId: prompt.id,
              latencyMs,
              tokenUsage: chunk.tokenUsage,
            })}\n\n`;
          }
        }
      } catch (error: any) {
        const latencyMs = Date.now() - startTime;
        await this.prisma.modelRun.update({
          where: { id: modelRun.id },
          data: { status: 'FAILED', completedAt: new Date(), latencyMs, error: error.message },
        });
        yield `event: error\ndata: ${JSON.stringify({ message: error.message })}\n\n`;
      }
    } else {
      // Fallback: non-streaming provider
      try {
        const result = await provider.generateResponse(content, bestModel.model.name);
        const latencyMs = Date.now() - startTime;
        await this.prisma.modelRun.update({
          where: { id: modelRun.id },
          data: { status: 'COMPLETED', completedAt: new Date(), latencyMs, tokenUsage: result.tokenUsage ?? undefined },
        });
        await this.prisma.response.create({
          data: { modelRunId: modelRun.id, content: result.content },
        });
        yield `event: token\ndata: ${JSON.stringify({ token: result.content })}\n\n`;
        yield `event: done\ndata: ${JSON.stringify({ promptId: prompt.id, latencyMs, tokenUsage: result.tokenUsage })}\n\n`;
      } catch (error: any) {
        const latencyMs = Date.now() - startTime;
        await this.prisma.modelRun.update({
          where: { id: modelRun.id },
          data: { status: 'FAILED', completedAt: new Date(), latencyMs, error: error.message },
        });
        yield `event: error\ndata: ${JSON.stringify({ message: error.message })}\n\n`;
      }
    }
  }

  /**
   * Select the best model for a given category based on historical data.
   * Falls back through: category win rate -> overall win rate -> random.
   */
  private async selectBestModel(
    category: PromptCategoryEnum,
    requireVision = false,
  ) {
    const activeModels = await this.prisma.model.findMany({
      where: {
        isActive: true,
        ...(requireVision ? { supportsVision: true } : {}),
      },
    });

    if (activeModels.length === 0) {
      throw new Error(
        requireVision
          ? 'No vision-capable models available'
          : 'No active models available',
      );
    }

    // Strategy 1: Best model for this specific category (by win rate)
    const categoryStats = await Promise.all(
      activeModels.map(async (model) => ({
        model,
        stats: await this.getModelCategoryStats(model.id, category),
      })),
    );

    const withCategoryData = categoryStats.filter(
      (s) => s.stats.sampleSize >= 3,
    );

    if (withCategoryData.length > 0) {
      // Sort by win rate, break ties with avg score
      withCategoryData.sort((a, b) => {
        const winDiff = b.stats.winRate - a.stats.winRate;
        if (Math.abs(winDiff) > 1) return winDiff;
        return b.stats.avgScore - a.stats.avgScore;
      });

      return {
        model: withCategoryData[0].model,
        reason: `highest win rate for ${category.toLowerCase()} (${withCategoryData[0].stats.winRate.toFixed(1)}% over ${withCategoryData[0].stats.sampleSize} evaluations)`,
        confidence: Math.min(withCategoryData[0].stats.sampleSize / 10, 1),
      };
    }

    // Strategy 2: Best model overall (by win rate)
    const overallStats = await Promise.all(
      activeModels.map(async (model) => ({
        model,
        stats: await this.getModelOverallStats(model.id),
      })),
    );

    const withOverallData = overallStats.filter(
      (s) => s.stats.sampleSize >= 2,
    );

    if (withOverallData.length > 0) {
      withOverallData.sort((a, b) => {
        const winDiff = b.stats.winRate - a.stats.winRate;
        if (Math.abs(winDiff) > 1) return winDiff;
        return b.stats.avgScore - a.stats.avgScore;
      });

      return {
        model: withOverallData[0].model,
        reason: `highest overall win rate (${withOverallData[0].stats.winRate.toFixed(1)}%, no category-specific data for ${category.toLowerCase()})`,
        confidence: Math.min(withOverallData[0].stats.sampleSize / 20, 0.7),
      };
    }

    // Strategy 3: Random selection (cold start)
    const randomModel =
      activeModels[Math.floor(Math.random() * activeModels.length)];
    return {
      model: randomModel,
      reason: 'random selection (no evaluation data yet)',
      confidence: 0,
    };
  }

  private async getModelCategoryStats(
    modelId: string,
    category: PromptCategoryEnum,
  ) {
    // Count wins for this model in this category
    const presentations = await this.prisma.blindPresentation.findMany({
      where: { prompt: { category } },
      include: { evaluation: true },
    });

    let wins = 0;
    let totalEvals = 0;
    const scores: number[] = [];

    for (const pres of presentations) {
      if (!pres.evaluation) continue;
      totalEvals++;

      const mapping = pres.mapping as Record<string, string>;
      const bestRunId = mapping[pres.evaluation.bestResponseLabel];
      if (bestRunId) {
        const run = await this.prisma.modelRun.findUnique({
          where: { id: bestRunId },
          select: { modelId: true },
        });
        if (run?.modelId === modelId) wins++;
      }

      // Collect scores
      const evalWithScores = await this.prisma.evaluation.findUnique({
        where: { id: pres.evaluation.id },
        include: { scores: true },
      });
      if (evalWithScores?.scores) {
        for (const score of evalWithScores.scores) {
          const runId = mapping[score.responseLabel];
          if (!runId) continue;
          const run = await this.prisma.modelRun.findUnique({
            where: { id: runId },
            select: { modelId: true },
          });
          if (run?.modelId === modelId) scores.push(score.score);
        }
      }
    }

    return {
      winRate: totalEvals > 0 ? (wins / totalEvals) * 100 : 0,
      avgScore:
        scores.length > 0
          ? scores.reduce((a, b) => a + b, 0) / scores.length
          : 0,
      sampleSize: totalEvals,
    };
  }

  private async getModelOverallStats(modelId: string) {
    const presentations = await this.prisma.blindPresentation.findMany({
      include: { evaluation: true },
    });

    let wins = 0;
    let totalEvals = 0;
    const scores: number[] = [];

    for (const pres of presentations) {
      if (!pres.evaluation) continue;
      totalEvals++;

      const mapping = pres.mapping as Record<string, string>;
      const bestRunId = mapping[pres.evaluation.bestResponseLabel];
      if (bestRunId) {
        const run = await this.prisma.modelRun.findUnique({
          where: { id: bestRunId },
          select: { modelId: true },
        });
        if (run?.modelId === modelId) wins++;
      }
    }

    return {
      winRate: totalEvals > 0 ? (wins / totalEvals) * 100 : 0,
      avgScore: 0,
      sampleSize: totalEvals,
    };
  }

  private async getCategoryLeaderboard(
    category: PromptCategoryEnum,
  ): Promise<RoutingTableEntry[]> {
    const models = await this.prisma.model.findMany({
      where: { isActive: true },
    });

    const entries: RoutingTableEntry[] = [];
    for (const model of models) {
      const stats = await this.getModelCategoryStats(model.id, category);
      entries.push({
        category: category.toLowerCase(),
        modelId: model.id,
        modelName: model.name,
        winRate: Math.round(stats.winRate * 100) / 100,
        avgScore: Math.round(stats.avgScore * 100) / 100,
        sampleSize: stats.sampleSize,
      });
    }

    return entries.sort((a, b) => b.winRate - a.winRate);
  }
}
