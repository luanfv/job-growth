import type { NestExpressApplication } from '@nestjs/platform-express';
import type { ErrorRequestHandler, json } from 'express';
import { HttpErrorCodeEnum } from './http-error-code.enum.ts';
import { HttpPresenter } from './http.presenter.ts';

export const emptyJsonBody = Symbol('emptyJsonBody');

export function configureHttp(app: NestExpressApplication): void {
  const jsonOptions = {
    strict: false,
    verify(request, _response, buffer) {
      if (buffer.length === 0)
        Object.assign(request, { [emptyJsonBody]: true });
    },
  } satisfies NonNullable<Parameters<typeof json>[0]>;
  app.useBodyParser('json', jsonOptions);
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
        code: HttpErrorCodeEnum.REQUEST_INVALID,
        message: 'A requisição deve conter um objeto JSON válido.',
      });
      response.status(result.status).json(result.body);
      return;
    }
    next(error);
  };
  app.use(handleParseError);
}
