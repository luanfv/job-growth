import { Body, Controller, Get, Post, Query, Res } from '@nestjs/common';
import {
  ApiBody,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { HttpPresenter } from '../../../../infra/http/http.presenter.ts';
import { ErrorCodeEnum } from '../../../../shared/error-code.enum.ts';
import { CreateDailyServiceErrorCodeEnum } from '../../application/create-daily/create-daily.service.error.ts';
import { CreateDailyServiceInput } from '../../application/create-daily/create-daily.service.input.ts';
import { CreateDailyService } from '../../application/create-daily/create-daily.service.ts';
import { ListDailiesServiceErrorCodeEnum } from '../../application/list-dailies/list-dailies.service.error.ts';
import { ListDailiesServiceInput } from '../../application/list-dailies/list-dailies.service.input.ts';
import { ListDailiesService } from '../../application/list-dailies/list-dailies.service.ts';
import { BRAZILIAN_DATE_PATTERN } from './brazilian-date.ts';
import { DailyCreateControllerInput } from './create-daily/daily-create.controller.input.ts';
import { DailyCreateControllerOutput } from './create-daily/daily-create.controller.output.ts';
import { validateDailyCreate } from './create-daily/daily-create.validator.ts';
import { DailyListControllerOutput } from './list-dailies/daily-list.controller.output.ts';
import { validateDailyList } from './list-dailies/daily-list.validator.ts';

const dailyHttpErrorCodes: Record<
  CreateDailyServiceErrorCodeEnum,
  ErrorCodeEnum
> = {
  [CreateDailyServiceErrorCodeEnum.DATE_INVALID]: ErrorCodeEnum.INVALID_REQUEST,
  [CreateDailyServiceErrorCodeEnum.DATE_OUT_OF_RANGE]:
    ErrorCodeEnum.DAILY_DATE_OUT_OF_RANGE,
  [CreateDailyServiceErrorCodeEnum.RATING_INVALID]:
    ErrorCodeEnum.DAILY_RATING_INVALID,
  [CreateDailyServiceErrorCodeEnum.DESCRIPTION_TOO_LONG]:
    ErrorCodeEnum.DAILY_DESCRIPTION_TOO_LONG,
  [CreateDailyServiceErrorCodeEnum.DATE_ALREADY_EXISTS]:
    ErrorCodeEnum.DAILY_DATE_ALREADY_EXISTS,
  [CreateDailyServiceErrorCodeEnum.UNEXPECTED_ERROR]:
    ErrorCodeEnum.UNEXPECTED_ERROR,
};

@ApiTags('Dailies')
@Controller('api/dailies')
export class DailyController {
  constructor(
    private readonly createDailyService: CreateDailyService,
    private readonly listDailiesService: ListDailiesService,
    private readonly presenter: HttpPresenter,
  ) {}

  @Post()
  @ApiBody({
    type: DailyCreateControllerInput,
    description:
      'Aceita apenas date, rating e description. Campos desconhecidos são rejeitados.',
  })
  @ApiCreatedResponse({ type: DailyCreateControllerOutput })
  @ApiResponse({
    status: 400,
    description:
      'INVALID_REQUEST: JSON/corpo inválido; campos obrigatórios ausentes ou nulos; tipos incorretos; campos desconhecidos; data inválida ou fora de DD/MM/YYYY.',
    schema: {
      type: 'object',
      required: ['code', 'message'],
      properties: {
        code: { type: 'string', enum: [ErrorCodeEnum.INVALID_REQUEST] },
        message: { type: 'string' },
        field: { type: 'string' },
      },
      example: {
        code: ErrorCodeEnum.INVALID_REQUEST,
        message: 'Informe uma data válida no formato DD/MM/YYYY.',
        field: 'date',
      },
    },
  })
  @ApiResponse({
    status: 422,
    description:
      'DAILY_DATE_OUT_OF_RANGE: A data deve estar entre hoje e os seis dias anteriores, inclusive. DAILY_RATING_INVALID: A avaliação deve ser AWFUL, BAD, OK, GOOD ou AWESOME. DAILY_DESCRIPTION_TOO_LONG: O relato deve ter no máximo 5.000 caracteres.',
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
    status: 409,
    description:
      'DAILY_DATE_ALREADY_EXISTS: conflito na restrição uq_dailies_date, inclusive concorrente.',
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
      example: {
        code: ErrorCodeEnum.DAILY_DATE_ALREADY_EXISTS,
        message: 'Já existe uma Daily para esta data.',
        field: 'date',
      },
    },
  })
  @ApiResponse({
    status: 500,
    description: 'Ocorreu um erro inesperado',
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
  async create(
    @Body() body: unknown,
    @Res() response: Response,
  ): Promise<void> {
    try {
      const request = validateDailyCreate(body);
      if (request.kind === 'failure' || request.value === null) {
        const failure = this.presenter.failure(request.error);
        response.status(failure.status).json(failure.body);
        return;
      }
      const result = await this.createDailyService.execute(
        new CreateDailyServiceInput({
          date: request.value.date,
          rating: request.value.rating,
          description: request.value.description ?? null,
        }),
      );
      if (result.kind === 'failure') {
        const { code, message, field } = result.error;
        const failure = this.presenter.failure({
          code: dailyHttpErrorCodes[code],
          message,
          field,
        });
        response.status(failure.status).json(failure.body);
        return;
      }
      const presented = this.presenter.present(result, {
        status: 201,
        map: (output) => new DailyCreateControllerOutput(output),
      });
      response.status(presented.status).json(presented.body);
    } catch {
      const failure = this.presenter.failure(null);
      response.status(failure.status).json(failure.body);
    }
  }

  @Get()
  @ApiOperation({
    operationId: 'DailyListController_list',
    summary: 'Listar Dailies por semana',
    description:
      'Consulta pela data de trabalho, com limites inclusivos. Semanas passadas vão de domingo a sábado. A semana atual vai de domingo até hoje em America/Sao_Paulo.',
  })
  @ApiQuery({
    name: 'date',
    required: false,
    description:
      'Único parâmetro aceito. Informe uma data de calendário em DD/MM/YYYY uma única vez. Se omitida, usa hoje em America/Sao_Paulo. Qualquer dia da semana atual pode ser usado como referência.',
    schema: {
      type: 'string',
      pattern: BRAZILIAN_DATE_PATTERN,
      example: '09/12/2026',
    },
  })
  @ApiOkResponse({ type: DailyListControllerOutput })
  @ApiResponse({
    status: 400,
    description:
      'Data inválida, parâmetro date repetido ou parâmetro desconhecido.',
    schema: {
      type: 'object',
      required: ['code', 'message', 'field'],
      properties: {
        code: { type: 'string', enum: [ErrorCodeEnum.INVALID_REQUEST] },
        message: { type: 'string' },
        field: { type: 'string' },
      },
      example: {
        code: ErrorCodeEnum.INVALID_REQUEST,
        message: 'Informe uma data válida no formato DD/MM/YYYY.',
        field: 'date',
      },
    },
  })
  @ApiResponse({
    status: 422,
    description: 'A data de referência pertence a uma semana futura.',
    schema: {
      type: 'object',
      required: ['code', 'message', 'field'],
      properties: {
        code: { type: 'string', enum: [ErrorCodeEnum.VALIDATION_ERROR] },
        message: { type: 'string' },
        field: { type: 'string', enum: ['date'] },
      },
      example: {
        code: ErrorCodeEnum.VALIDATION_ERROR,
        message: 'A semana consultada deve ser a atual ou uma semana anterior.',
        field: 'date',
      },
    },
  })
  @ApiResponse({
    status: 500,
    description: 'Erro inesperado durante a listagem.',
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
  async list(
    @Query() query: unknown,
    @Res() response: Response,
  ): Promise<void> {
    try {
      const request = validateDailyList(query);
      if (request.kind === 'failure') {
        const failure = this.presenter.failure(request.error);
        response.status(failure.status).json(failure.body);
        return;
      }

      const result = await this.listDailiesService.execute(
        new ListDailiesServiceInput(request.value.date),
      );
      if (result.kind === 'failure') {
        const { code, message, field } = result.error;
        const failure = this.presenter.failure(
          code === ListDailiesServiceErrorCodeEnum.FUTURE_WEEK
            ? { code: ErrorCodeEnum.VALIDATION_ERROR, message, field }
            : null,
        );
        response.status(failure.status).json(failure.body);
        return;
      }

      const presented = this.presenter.present(result, {
        status: 200,
        map: (output) => new DailyListControllerOutput(output),
      });
      response.status(presented.status).json(presented.body);
    } catch {
      const failure = this.presenter.failure(null);
      response.status(failure.status).json(failure.body);
    }
  }
}
