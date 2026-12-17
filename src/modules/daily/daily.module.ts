import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { HttpPresenter } from '../../infra/http/http.presenter.ts';
import { CreateDailyService } from './application/create-daily/create-daily.service.ts';
import { DailyRepository } from './application/daily.repository.ts';
import { ListDailiesService } from './application/list-dailies/list-dailies.service.ts';
import { DailyController } from './infra/controllers/daily.controller.ts';
import { DailyEntity } from './infra/repositories/daily.entity.ts';
import { TypeormDailyRepository } from './infra/repositories/typeorm-daily.repository.ts';

@Module({
  imports: [TypeOrmModule.forFeature([DailyEntity])],
  controllers: [DailyController],
  providers: [
    HttpPresenter,
    CreateDailyService,
    ListDailiesService,
    { provide: DailyRepository, useClass: TypeormDailyRepository },
  ],
})
export class DailyModule {}
