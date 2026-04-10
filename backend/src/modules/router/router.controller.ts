import { Controller, Post, Get, Body, Res, Header } from '@nestjs/common';
import { Response } from 'express';
import { RouterService } from './router.service';
import { RoutePromptDto } from './dto/route-prompt.dto';

@Controller('api/router')
export class RouterController {
  constructor(private routerService: RouterService) {}

  @Post('complete')
  async routeAndComplete(@Body() dto: RoutePromptDto) {
    return this.routerService.route(dto.content, dto.category, dto.imageBase64);
  }

  @Post('stream')
  @Header('Content-Type', 'text/event-stream')
  @Header('Cache-Control', 'no-cache')
  @Header('Connection', 'keep-alive')
  async routeStream(@Body() dto: RoutePromptDto, @Res() res: Response) {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    try {
      for await (const event of this.routerService.routeStream(
        dto.content,
        dto.category,
      )) {
        res.write(event);
      }
    } catch (error: any) {
      res.write(
        `event: error\ndata: ${JSON.stringify({ message: error.message })}\n\n`,
      );
    }

    res.end();
  }

  @Get('routing-table')
  async getRoutingTable() {
    return this.routerService.getRoutingTable();
  }
}
