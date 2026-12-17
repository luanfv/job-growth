import { describe, expect, it } from '@jest/globals';
import { DailyError, DailyErrorCodeEnum } from './daily.error.ts';

describe('DailyError unit tests', () => {
  describe('WHEN created for an invalid rating', () => {
    it('SHOULD expose the message, code, and field', () => {
      const error = new DailyError(
        'Invalid rating',
        DailyErrorCodeEnum.RATING_INVALID,
        'rating',
      );

      expect(error).toMatchObject({
        message: 'Invalid rating',
        code: DailyErrorCodeEnum.RATING_INVALID,
        field: 'rating',
      });
    });
  });
});
