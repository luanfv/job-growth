import { Body, Controller, Post, Res } from '@nestjs/common';
import {
  ApiBody,
  ApiCreatedResponse,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { ErrorCodeEnum } from '../../../../shared/error-code.enum.ts';
import { HttpPresenter } from '../../../../infra/http/http.presenter.ts';
import { CreateDailyService } from '../../application/create-daily.service.ts';
import { CreateDailyServiceErrorCodeEnum } from '../../application/create-daily.service.error.ts';
import { CreateDailyServiceInput } from '../../application/create-daily.service.input.ts';
import { DailyCreateControllerInput } from './daily-create.controller.input.ts';
import { DailyCreateControllerOutput } from './daily-create.controller.output.ts';
import { DailyCreateValidator } from './daily-create.validator.ts';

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
    private readonly service: CreateDailyService,
    private readonly validator: DailyCreateValidator,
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
      const request = this.validator.validate(body);
      if (request.kind === 'failure' || request.value === null) {
        const failure = this.presenter.failure(request.error);
        response.status(failure.status).json(failure.body);
        return;
      }
      const result = await this.service.execute(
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
}
