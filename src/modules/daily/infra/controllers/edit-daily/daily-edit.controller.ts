import { Controller, Param, Patch, Req, Res } from '@nestjs/common';
import {
  ApiBody,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { emptyJsonBody } from '../../../../../infra/http/configure-http.ts';
import { HttpPresenter } from '../../../../../infra/http/http.presenter.ts';
import { ErrorCodeEnum } from '../../../../../shared/error-code.enum.ts';
import { dailyNotFound } from '../../../application/daily-not-found.error.ts';
import { EditDailyServiceErrorCodeEnum } from '../../../application/edit-daily/edit-daily.service.error.ts';
import { EditDailyServiceInput } from '../../../application/edit-daily/edit-daily.service.input.ts';
import { EditDailyService } from '../../../application/edit-daily/edit-daily.service.ts';
import { BRAZILIAN_DATE_PATTERN } from '../brazilian-date.ts';
import { validateDailyId } from '../daily-id.validator.ts';
import { DailyEditControllerOutput } from './daily-edit.controller.output.ts';
import { validateDailyEdit } from './daily-edit.validator.ts';

const editDailyHttpErrorCodes: Record<
  EditDailyServiceErrorCodeEnum,
  ErrorCodeEnum
> = {
  [EditDailyServiceErrorCodeEnum.NOT_FOUND]: ErrorCodeEnum.DAILY_NOT_FOUND,
  [EditDailyServiceErrorCodeEnum.DATE_INVALID]: ErrorCodeEnum.INVALID_REQUEST,
  [EditDailyServiceErrorCodeEnum.DATE_OUT_OF_RANGE]:
    ErrorCodeEnum.DAILY_DATE_OUT_OF_RANGE,
  [EditDailyServiceErrorCodeEnum.RATING_INVALID]:
    ErrorCodeEnum.DAILY_RATING_INVALID,
  [EditDailyServiceErrorCodeEnum.DESCRIPTION_TOO_LONG]:
    ErrorCodeEnum.DAILY_DESCRIPTION_TOO_LONG,
  [EditDailyServiceErrorCodeEnum.DATE_ALREADY_EXISTS]:
    ErrorCodeEnum.DAILY_DATE_ALREADY_EXISTS,
};

@ApiTags('Dailies')
@Controller('api/dailies')
export class DailyEditController {
  constructor(
    private readonly service: EditDailyService,
    private readonly presenter: HttpPresenter,
  ) {}

  @Patch(':id')
  @ApiOperation({ summary: 'Editar uma Daily' })
  @ApiParam({
    name: 'id',
    schema: { type: 'string', format: 'uuid' },
    example: 'a8c7b61c-24c0-4c1d-91d9-9ea07dad623e',
    description: 'UUID da Daily.',
  })
  @ApiBody({
    description:
      'Envie pelo menos um campo editável. Campos omitidos preservam o valor armazenado.',
    schema: {
      type: 'object',
      minProperties: 1,
      additionalProperties: false,
      properties: {
        date: {
          type: 'string',
          pattern: BRAZILIAN_DATE_PATTERN,
          description:
            'Data em DD/MM/YYYY. Aceita de sete dias antes até sete dias depois do dia de criação, inclusive, limitada a hoje. Ambas as referências usam America/Sao_Paulo.',
        },
        rating: {
          type: 'string',
          description:
            'AWFUL, BAD, OK, GOOD ou AWESOME após remover espaços externos e converter para maiúsculas.',
        },
        description: {
          type: 'string',
          nullable: true,
          description:
            'Até 5.000 pontos de código Unicode após remover espaços externos. Preserva quebras de linha internas. Null ou texto vazio limpa o relato.',
        },
      },
      example: { date: '10/01/2026', rating: ' good ' },
    },
  })
  @ApiOkResponse({ type: DailyEditControllerOutput })
  @ApiResponse({
    status: 400,
    description: 'JSON, corpo, campos ou data inválidos.',
    schema: {
      type: 'object',
      required: ['code', 'message'],
      properties: {
        code: { type: 'string', enum: [ErrorCodeEnum.INVALID_REQUEST] },
        message: { type: 'string' },
        field: { type: 'string' },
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
    status: 409,
    description: 'Data já utilizada por outra Daily.',
    schema: {
      type: 'object',
      required: ['code', 'message', 'field'],
      properties: {
        code: {
          type: 'string',
          enum: [ErrorCodeEnum.DAILY_DATE_ALREADY_EXISTS],
        },
        message: { type: 'string' },
        field: { type: 'string', enum: ['date'] },
      },
    },
  })
  @ApiResponse({
    status: 422,
    description:
      'Data fora da janela de edição ou futura, avaliação inválida ou relato acima do limite.',
    schema: {
      type: 'object',
      required: ['code', 'message', 'field'],
      properties: {
        code: {
          type: 'string',
          enum: [
            ErrorCodeEnum.DAILY_DATE_OUT_OF_RANGE,
            ErrorCodeEnum.DAILY_RATING_INVALID,
            ErrorCodeEnum.DAILY_DESCRIPTION_TOO_LONG,
          ],
        },
        message: { type: 'string' },
        field: { type: 'string', enum: ['date', 'rating', 'description'] },
      },
    },
  })
  @ApiResponse({
    status: 500,
    description: 'Erro inesperado durante a edição.',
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
  async edit(
    @Param('id') id: string,
    @Req()
    request: Request<{ id: string }, unknown, unknown> & {
      [emptyJsonBody]?: true;
    },
    @Res() response: Response,
  ): Promise<void> {
    try {
      const validation = validateDailyEdit(
        request[emptyJsonBody] ? undefined : request.body,
      );
      if (validation.kind === 'failure') {
        const failure = this.presenter.failure(validation.error);
        response.status(failure.status).json(failure.body);
        return;
      }
      const validatedId = validateDailyId(id);
      if (validatedId.kind === 'failure') {
        const failure = this.presenter.failure(validatedId.error);
        response.status(failure.status).json(failure.body);
        return;
      }
      const result = await this.service.execute(
        new EditDailyServiceInput({
          id: validatedId.value,
          date: validation.value.date,
          rating: validation.value.rating,
          description: validation.value.description,
        }),
      );
      if (result.kind === 'failure') {
        const { code, message, field } = result.error;
        const failure = this.presenter.failure({
          code:
            code && Object.hasOwn(editDailyHttpErrorCodes, code)
              ? editDailyHttpErrorCodes[code]
              : undefined,
          message,
          field,
        });
        response.status(failure.status).json(failure.body);
        return;
      }
      const presented = this.presenter.present(result, {
        status: 200,
        map: (output) => new DailyEditControllerOutput(output),
      });
      response.status(presented.status).json(presented.body);
    } catch {
      const failure = this.presenter.failure(null);
      response.status(failure.status).json(failure.body);
    }
  }
}
