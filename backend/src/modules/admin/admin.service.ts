import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class AdminService {
  constructor(private prisma: PrismaService) {}

  async getOverallStats(filters?: {
    category?: string;
    dateFrom?: string;
    dateTo?: string;
  }) {
    const models = await this.prisma.model.findMany();
    const stats = [];

    for (const model of models) {
      const whereClause: any = { modelId: model.id };
      if (filters?.category) {
        whereClause.prompt = { category: filters.category.toUpperCase() };
      }
      if (filters?.dateFrom || filters?.dateTo) {
        whereClause.createdAt = {};
        if (filters.dateFrom)
          whereClause.createdAt.gte = new Date(filters.dateFrom);
        if (filters.dateTo)
          whereClause.createdAt.lte = new Date(filters.dateTo);
      }

      const totalRuns = await this.prisma.modelRun.count({
        where: whereClause,
      });

      const failedRuns = await this.prisma.modelRun.count({
        where: { ...whereClause, status: 'FAILED' },
      });

      const completedRuns = await this.prisma.modelRun.findMany({
        where: { ...whereClause, status: 'COMPLETED' },
        select: { latencyMs: true },
      });

      const avgLatency =
        completedRuns.length > 0
          ? completedRuns.reduce((sum, r) => sum + (r.latencyMs || 0), 0) /
            completedRuns.length
          : 0;

      // Calculate win rate: how often this model's response was chosen as best
      const wins = await this.getWinCount(model.id, filters);
      const totalEvaluations = await this.getTotalEvaluations(filters);
      const winRate =
        totalEvaluations > 0 ? (wins / totalEvaluations) * 100 : 0;

      // Calculate average score
      const avgScore = await this.getAvgScore(model.id, filters);

      stats.push({
        modelId: model.id,
        modelName: model.name,
        provider: model.provider,
        avgScore: Math.round(avgScore * 100) / 100,
        winRate: Math.round(winRate * 100) / 100,
        totalRuns,
        avgLatencyMs: Math.round(avgLatency),
        failureRate:
          totalRuns > 0
            ? Math.round((failedRuns / totalRuns) * 100 * 100) / 100
            : 0,
      });
    }

    return stats;
  }

  async getStatsByCategory(category?: string) {
    const categories = category
      ? [category.toUpperCase()]
      : [
          'CODING',
          'INFORMATIVE_QUESTIONS',
          'REASONING',
          'IMAGE_ANALYSIS',
          'OTHER',
        ];
    const models = await this.prisma.model.findMany();
    const results = [];

    for (const cat of categories) {
      for (const model of models) {
        const runs = await this.prisma.modelRun.count({
          where: {
            modelId: model.id,
            prompt: { category: cat as any },
            status: 'COMPLETED',
          },
        });

        if (runs === 0) continue;

        const avgScore = await this.getAvgScore(model.id, { category: cat });
        const wins = await this.getWinCount(model.id, { category: cat });
        const totalEvals = await this.getTotalEvaluations({ category: cat });

        results.push({
          category: cat.toLowerCase(),
          modelId: model.id,
          modelName: model.name,
          avgScore: Math.round(avgScore * 100) / 100,
          winRate:
            totalEvals > 0
              ? Math.round((wins / totalEvals) * 100 * 100) / 100
              : 0,
          count: runs,
        });
      }
    }

    return results;
  }

  async getRecentActivity(limit = 20) {
    return this.prisma.prompt.findMany({
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        blindPresentation: {
          include: {
            evaluation: { include: { scores: true } },
          },
        },
        modelRuns: {
          select: { status: true, model: { select: { name: true } } },
        },
      },
    });
  }

  async getModelComparison() {
    return this.getOverallStats();
  }

  private async getWinCount(
    modelId: string,
    filters?: { category?: string },
  ) {
    // Find evaluations where this model's response was chosen as best
    const presentations = await this.prisma.blindPresentation.findMany({
      where: filters?.category
        ? { prompt: { category: filters.category.toUpperCase() as any } }
        : undefined,
      include: { evaluation: true },
    });

    let wins = 0;
    for (const pres of presentations) {
      if (!pres.evaluation) continue;
      const mapping = pres.mapping as Record<string, string>;
      const bestRunId = mapping[pres.evaluation.bestResponseLabel];
      if (!bestRunId) continue;

      const run = await this.prisma.modelRun.findUnique({
        where: { id: bestRunId },
        select: { modelId: true },
      });
      if (run?.modelId === modelId) wins++;
    }
    return wins;
  }

  private async getTotalEvaluations(filters?: { category?: string }) {
    return this.prisma.evaluation.count({
      where: filters?.category
        ? {
            blindPresentation: {
              prompt: { category: filters.category.toUpperCase() as any },
            },
          }
        : undefined,
    });
  }

  private async getAvgScore(
    modelId: string,
    filters?: { category?: string },
  ) {
    const presentations = await this.prisma.blindPresentation.findMany({
      where: filters?.category
        ? { prompt: { category: filters.category.toUpperCase() as any } }
        : undefined,
      include: { evaluation: { include: { scores: true } } },
    });

    const scores: number[] = [];
    for (const pres of presentations) {
      if (!pres.evaluation?.scores) continue;
      const mapping = pres.mapping as Record<string, string>;

      for (const score of pres.evaluation.scores) {
        const runId = mapping[score.responseLabel];
        if (!runId) continue;
        const run = await this.prisma.modelRun.findUnique({
          where: { id: runId },
          select: { modelId: true },
        });
        if (run?.modelId === modelId) {
          scores.push(score.score);
        }
      }
    }

    return scores.length > 0
      ? scores.reduce((a, b) => a + b, 0) / scores.length
      : 0;
  }
}
