import { describe, expect, it } from '@jest/globals';
import { ErrorCodeEnum } from '../../../shared/error-code.enum.ts';
import { DailyError } from './daily.error.ts';

describe('DailyError unit tests', () => {
  describe('WHEN created for an invalid rating', () => {
    it('SHOULD expose the message, code, and field', () => {
      const error = new DailyError(
        'Invalid rating',
        ErrorCodeEnum.DAILY_RATING_INVALID,
        'rating',
      );

      expect(error).toMatchObject({
        message: 'Invalid rating',
        code: ErrorCodeEnum.DAILY_RATING_INVALID,
        field: 'rating',
      });
    });
  });
});
