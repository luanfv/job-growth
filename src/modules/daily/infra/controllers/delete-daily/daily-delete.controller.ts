import { Controller, Delete, Param, Res } from '@nestjs/common';
import {
  ApiNoContentResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { HttpPresenter } from '../../../../../infra/http/http.presenter.ts';
import { ErrorCodeEnum } from '../../../../../shared/error-code.enum.ts';
import { dailyNotFound } from '../../../application/daily-not-found.error.ts';
import { DeleteDailyServiceInput } from '../../../application/delete-daily/delete-daily.service.input.ts';
import { DeleteDailyService } from '../../../application/delete-daily/delete-daily.service.ts';
import { validateDailyId } from '../daily-id.validator.ts';

@ApiTags('Dailies')
@Controller('api/dailies')
export class DailyDeleteController {
  constructor(
    private readonly service: DeleteDailyService,
    private readonly presenter: HttpPresenter,
  ) {}

  @Delete(':id')
  @ApiOperation({
    summary: 'Excluir uma Daily',
    description:
      'Remove a Daily indicada pelo UUID do caminho, inclusive registros antigos. A query e o corpo JSON são ignorados.',
  })
  @ApiParam({
    name: 'id',
    schema: { type: 'string', format: 'uuid' },
    example: 'a8c7b61c-24c0-4c1d-91d9-9ea07dad623e',
    description: 'UUID da Daily.',
  })
  @ApiNoContentResponse({ description: 'Daily excluída.' })
  @ApiResponse({
    status: 400,
    description: 'JSON malformado.',
    schema: {
      type: 'object',
      required: ['code', 'message'],
      properties: {
        code: { type: 'string', enum: [ErrorCodeEnum.INVALID_REQUEST] },
        message: { type: 'string' },
      },
      example: {
        code: ErrorCodeEnum.INVALID_REQUEST,
        message: 'A requisição deve conter um objeto JSON válido.',
      },
    },
  })
  @ApiResponse({
    status: 404,
    description: 'UUID malformado ou Daily inexistente.',
    schema: {
      type: 'object',
      required: ['code', 'message'],
      properties: {
        code: { type: 'string', enum: [ErrorCodeEnum.DAILY_NOT_FOUND] },
        message: { type: 'string' },
      },
      example: dailyNotFound,
    },
  })
  @ApiResponse({
    status: 500,
    description: 'Erro inesperado durante a exclusão.',
    schema: {
      type: 'object',
      required: ['code', 'message'],
      properties: {
        code: { type: 'string', enum: [ErrorCodeEnum.UNEXPECTED_ERROR] },
        message: { type: 'string' },
      },
      example: {
        code: ErrorCodeEnum.UNEXPECTED_ERROR,
        message: 'Ocorreu um erro inesperado',
      },
    },
  })
  async delete(
    @Param('id') id: unknown,
    @Res() response: Response,
  ): Promise<void> {
    try {
      const validatedId = validateDailyId(id);
      const result =
        validatedId.kind === 'failure'
          ? validatedId
          : await this.service.execute(
              new DeleteDailyServiceInput(validatedId.value),
            );
      if (result.kind === 'success') {
        response.status(204).end();
        return;
      }
      const failure = this.presenter.failure(result.error);
      response.status(failure.status).json(failure.body);
    } catch {
      const failure = this.presenter.failure(null);
      response.status(failure.status).json(failure.body);
    }
  }
}
