import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateEvaluationDto } from './dto/create-evaluation.dto';

@Injectable()
export class EvaluationsService {
  constructor(private prisma: PrismaService) {}

  async create(dto: CreateEvaluationDto) {
    // Validate scores range
    if (dto.scores) {
      for (const s of dto.scores) {
        if (s.score < 1 || s.score > 10) {
          throw new BadRequestException(
            `Score must be between 1 and 10, got ${s.score}`,
          );
        }
      }
    }

    return this.prisma.evaluation.create({
      data: {
        blindPresentationId: dto.blindPresentationId,
        bestResponseLabel: dto.bestResponseLabel,
        scores: dto.scores
          ? {
              create: dto.scores.map((s) => ({
                responseLabel: s.responseLabel,
                score: s.score,
              })),
            }
          : undefined,
      },
      include: { scores: true },
    });
  }

  async findByPresentation(blindPresentationId: string) {
    return this.prisma.evaluation.findUnique({
      where: { blindPresentationId },
      include: { scores: true },
    });
  }
}
