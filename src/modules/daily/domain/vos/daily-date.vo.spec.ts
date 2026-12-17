import { describe, expect, it } from '@jest/globals';
import { ErrorCodeEnum } from '../../../../shared/error-code.enum.ts';
import { DailyDateVO } from './daily-date.vo.ts';

describe('DailyDateVO unit tests', () => {
  describe('WHEN the input is a valid leap day', () => {
    it('SHOULD preserve the ISO date', () => {
      expect(DailyDateVO.create({ value: '2024-02-29' }).value?.value).toBe(
        '2024-02-29',
      );
    });
  });

  describe('WHEN the input is invalid', () => {
    it.each(['2026-02-29', '2026-04-31', '0000-01-01', '17/12/2026'])(
      'SHOULD reject %s',
      (value) => {
        expect(DailyDateVO.create({ value }).error?.code).toBe(
          ErrorCodeEnum.INVALID_REQUEST,
        );
      },
    );
  });
});
