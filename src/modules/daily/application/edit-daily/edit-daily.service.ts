import { Injectable } from '@nestjs/common';
import { Result } from '../../../../shared/result.ts';
import { DailyErrorCodeEnum } from '../../domain/daily.error.ts';
import {
  DailyRepository,
  DailyRepositoryErrorCodeEnum,
} from '../daily.repository.ts';
import { saoPauloDate } from '../sao-paulo-date.ts';
import {
  EditDailyServiceErrorCodeEnum,
  type EditDailyServiceError,
} from './edit-daily.service.error.ts';
import type { EditDailyServiceInput } from './edit-daily.service.input.ts';
import { EditDailyServiceOutput } from './edit-daily.service.output.ts';

const editDailyErrorCodes: Record<
  DailyErrorCodeEnum | DailyRepositoryErrorCodeEnum,
  EditDailyServiceErrorCodeEnum
> = {
  [DailyErrorCodeEnum.DATE_INVALID]: EditDailyServiceErrorCodeEnum.DATE_INVALID,
  [DailyErrorCodeEnum.DATE_OUT_OF_RANGE]:
    EditDailyServiceErrorCodeEnum.DATE_OUT_OF_RANGE,
  [DailyErrorCodeEnum.RATING_INVALID]:
    EditDailyServiceErrorCodeEnum.RATING_INVALID,
  [DailyErrorCodeEnum.DESCRIPTION_TOO_LONG]:
    EditDailyServiceErrorCodeEnum.DESCRIPTION_TOO_LONG,
  [DailyRepositoryErrorCodeEnum.DATE_ALREADY_EXISTS]:
    EditDailyServiceErrorCodeEnum.DATE_ALREADY_EXISTS,
};

@Injectable()
export class EditDailyService {
  constructor(private readonly repository: DailyRepository) {}

  async execute(
    input: EditDailyServiceInput,
  ): Promise<Result<EditDailyServiceOutput, EditDailyServiceError>> {
    const edited = await this.repository.updateById(input.id, (daily) => {
      const now = new Date();
      return daily.edit({
        date: input.date,
        rating: input.rating,
        description: input.description,
        createdOn: saoPauloDate(daily.createdAt),
        today: saoPauloDate(now),
        now,
      });
    });
    if (edited.kind === 'failure') {
      const { code, message, field } = edited.error;
      if (!Object.hasOwn(editDailyErrorCodes, code)) {
        return Result.failure({ message: 'Ocorreu um erro inesperado' });
      }
      return Result.failure({
        code: editDailyErrorCodes[code],
        message,
        field,
      });
    }
    if (edited.value === null) {
      return Result.failure({
        code: EditDailyServiceErrorCodeEnum.NOT_FOUND,
        message: 'Daily não encontrada.',
      });
    }
    return Result.success(new EditDailyServiceOutput(edited.value));
  }
}
