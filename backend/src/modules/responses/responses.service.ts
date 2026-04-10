import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ANONYMOUS_LABELS, COMPARISON_PAIR_SIZE } from '../../common/constants';

@Injectable()
export class ResponsesService {
  constructor(private prisma: PrismaService) {}

  async getBlindPresentation(promptId: string) {
    // Return existing presentation if available
    const existing = await this.prisma.blindPresentation.findUnique({
      where: { promptId },
    });
    if (existing) return existing;

    // Build a new one from completed runs
    const modelRuns = await this.prisma.modelRun.findMany({
      where: { promptId, status: 'COMPLETED' },
      include: { response: true },
    });

    if (modelRuns.length === 0) {
      throw new NotFoundException('No completed responses yet for this prompt');
    }

    // Shuffle and pick exactly 2 for head-to-head comparison
    const shuffled = [...modelRuns].sort(() => Math.random() - 0.5);
    const selected = shuffled.slice(0, COMPARISON_PAIR_SIZE);

    // Build mapping: label -> modelRunId
    const mapping: Record<string, string> = {};
    selected.forEach((run, i) => {
      mapping[ANONYMOUS_LABELS[i]] = run.id;
    });

    return this.prisma.blindPresentation.create({
      data: { promptId, mapping },
    });
  }

  async getBlindResponses(promptId: string) {
    const presentation = await this.getBlindPresentation(promptId);
    const mapping = presentation.mapping as Record<string, string>;

    const modelRunIds = Object.values(mapping);
    const modelRuns = await this.prisma.modelRun.findMany({
      where: { id: { in: modelRunIds } },
      include: { response: true },
    });

    const runMap = new Map(modelRuns.map((r) => [r.id, r]));

    return {
      blindPresentationId: presentation.id,
      responses: Object.entries(mapping).map(([label, runId]) => {
        const run = runMap.get(runId);
        return {
          label,
          content: run?.response?.content ?? '[No response]',
          latencyMs: run?.latencyMs ?? 0,
          tokenCount: (run?.tokenUsage as any)?.totalTokens ?? undefined,
        };
      }),
    };
  }
}
