import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { AdminService } from './admin.service';
import { AdminGuard } from '../auth/admin.guard';

@Controller('api/admin')
@UseGuards(AdminGuard)
export class AdminController {
  constructor(private adminService: AdminService) {}

  @Get('stats')
  getOverallStats(
    @Query('category') category?: string,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
  ) {
    return this.adminService.getOverallStats({ category, dateFrom, dateTo });
  }

  @Get('stats/category')
  getStatsByCategory(@Query('category') category?: string) {
    return this.adminService.getStatsByCategory(category);
  }

  @Get('stats/recent')
  getRecentActivity(@Query('limit') limit?: string) {
    return this.adminService.getRecentActivity(
      limit ? parseInt(limit, 10) : 20,
    );
  }

  @Get('stats/comparison')
  getModelComparison() {
    return this.adminService.getModelComparison();
  }
}
