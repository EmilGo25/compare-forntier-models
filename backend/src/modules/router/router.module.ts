import { Module } from '@nestjs/common';
import { RouterController } from './router.controller';
import { RouterService } from './router.service';
import { ProvidersModule } from '../../providers/providers.module';
import { CategoriesModule } from '../categories/categories.module';

@Module({
  imports: [ProvidersModule, CategoriesModule],
  controllers: [RouterController],
  providers: [RouterService],
  exports: [RouterService],
})
export class RouterModule {}
