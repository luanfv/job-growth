import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { HttpPresenter } from '../../infra/http/http.presenter.ts';
import { CreateDailyService } from './application/create-daily/create-daily.service.ts';
import { DailyRepository } from './application/daily.repository.ts';
import { DeleteDailyService } from './application/delete-daily/delete-daily.service.ts';
import { EditDailyService } from './application/edit-daily/edit-daily.service.ts';
import { ListDailiesService } from './application/list-dailies/list-dailies.service.ts';
import { DailyController } from './infra/controllers/daily.controller.ts';
import { DailyDeleteController } from './infra/controllers/delete-daily/daily-delete.controller.ts';
import { DailyEditController } from './infra/controllers/edit-daily/daily-edit.controller.ts';
import { DailyEntity } from './infra/repositories/daily.entity.ts';
import { TypeormDailyRepository } from './infra/repositories/typeorm-daily.repository.ts';

@Module({
  imports: [TypeOrmModule.forFeature([DailyEntity])],
  controllers: [DailyController, DailyEditController, DailyDeleteController],
  providers: [
    HttpPresenter,
    CreateDailyService,
    EditDailyService,
    DeleteDailyService,
    ListDailiesService,
    { provide: DailyRepository, useClass: TypeormDailyRepository },
  ],
})
export class DailyModule {}
