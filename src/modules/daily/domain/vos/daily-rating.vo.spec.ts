import { describe, expect, it } from '@jest/globals';
import { ErrorCodeEnum } from '../../../../shared/error-code.enum.ts';
import { DailyRatingVO } from './daily-rating.vo.ts';

describe('DailyRatingVO unit tests', () => {
  describe('WHEN the rating can be normalized to an allowed value', () => {
    it.each(['AWFUL', 'BAD', 'OK', 'GOOD', 'AWESOME'])(
      'SHOULD normalize to %s',
      (rating) => {
        expect(
          DailyRatingVO.create({ value: ` ${rating.toLowerCase()} ` }).value
            ?.value,
        ).toBe(rating);
      },
    );
  });

  describe('WHEN the normalized rating is outside the allowed values', () => {
    it('SHOULD return a rating error', () => {
      expect(DailyRatingVO.create({ value: ' great ' }).error?.code).toBe(
        ErrorCodeEnum.DAILY_RATING_INVALID,
      );
    });
  });
});
