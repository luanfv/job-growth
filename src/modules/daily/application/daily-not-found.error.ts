import { ErrorCodeEnum } from '../../../shared/error-code.enum.ts';

export const dailyNotFound = {
  code: ErrorCodeEnum.DAILY_NOT_FOUND,
  message: 'Daily não encontrada.',
} as const;
