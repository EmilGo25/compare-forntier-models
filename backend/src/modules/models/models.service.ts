import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class ModelsService {
  constructor(private prisma: PrismaService) {}

  findAll() {
    return this.prisma.model.findMany({ orderBy: { name: 'asc' } });
  }

  findActive() {
    return this.prisma.model.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
    });
  }

  findById(id: string) {
    return this.prisma.model.findUnique({ where: { id } });
  }
}
