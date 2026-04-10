import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { PromptCategoryEnum } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CategoriesService } from '../categories/categories.service';
import { CreatePromptDto } from './dto/create-prompt.dto';

@Injectable()
export class PromptsService {
  constructor(
    private prisma: PrismaService,
    private categories: CategoriesService,
    @InjectQueue('model-runs') private modelRunsQueue: Queue,
  ) {}

  async create(dto: CreatePromptDto) {
    // Create or reuse session
    let sessionId = dto.sessionId;
    if (!sessionId) {
      const session = await this.prisma.session.create({ data: {} });
      sessionId = session.id;
    }

    // Auto-categorize
    const { category: autoCategory, tags: autoTags } =
      this.categories.categorize(dto.content);

    const category = dto.category
      ? (dto.category.toUpperCase() as PromptCategoryEnum)
      : autoCategory;
    const tags = dto.tags && dto.tags.length > 0 ? dto.tags : autoTags;

    const prompt = await this.prisma.prompt.create({
      data: {
        sessionId,
        content: dto.content,
        imageBase64: dto.imageBase64 ?? null,
        category,
        tags,
      },
      include: { session: true },
    });

    // Enqueue fan-out job
    await this.modelRunsQueue.add('fan-out', { promptId: prompt.id });

    return prompt;
  }

  async findById(id: string) {
    return this.prisma.prompt.findUnique({
      where: { id },
      include: {
        modelRuns: {
          include: { response: true },
          orderBy: { createdAt: 'asc' },
        },
        blindPresentation: true,
        session: true,
      },
    });
  }

  async findBySession(sessionId: string) {
    return this.prisma.prompt.findMany({
      where: { sessionId },
      include: { blindPresentation: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getStatus(id: string) {
    const prompt = await this.prisma.prompt.findUnique({
      where: { id },
      include: {
        modelRuns: { select: { status: true } },
        blindPresentation: { select: { id: true } },
      },
    });
    if (!prompt) return null;

    const total = prompt.modelRuns.length;
    const completed = prompt.modelRuns.filter(
      (r) => r.status === 'COMPLETED' || r.status === 'FAILED',
    ).length;

    return {
      promptId: id,
      total,
      completed,
      ready: total > 0 && completed === total,
      blindPresentationId: prompt.blindPresentation?.id ?? null,
    };
  }
}
