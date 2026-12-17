import type { NestExpressApplication } from '@nestjs/platform-express';
import type { ErrorRequestHandler } from 'express';
import { ErrorCodeEnum } from '../../shared/error-code.enum.ts';
import { HttpPresenter } from './http.presenter.ts';

export function configureHttp(app: NestExpressApplication): void {
  app.useBodyParser('json', { strict: false });
  const handleParseError: ErrorRequestHandler = (
    error: unknown,
    _request,
    response,
    next,
  ) => {
    if (
      error instanceof SyntaxError &&
      'type' in error &&
      error.type === 'entity.parse.failed'
    ) {
      const result = new HttpPresenter().failure({
        code: ErrorCodeEnum.INVALID_REQUEST,
        message: 'A requisição deve conter um objeto JSON válido.',
      });
      response.status(result.status).json(result.body);
      return;
    }
    next(error);
  };
  app.use(handleParseError);
}
