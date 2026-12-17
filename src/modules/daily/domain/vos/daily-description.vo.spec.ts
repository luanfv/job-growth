import { describe, expect, it } from '@jest/globals';
import { ErrorCodeEnum } from '../../../../shared/error-code.enum.ts';
import { DailyDescriptionVO } from './daily-description.vo.ts';

describe('DailyDescriptionVO unit tests', () => {
  describe('WHEN the description is absent or blank', () => {
    it.each([{}, { value: null }, { value: '' }, { value: ' \n\t ' }])(
      'SHOULD normalize %j to null',
      (input) => {
        expect(DailyDescriptionVO.create(input).value?.value).toBeNull();
      },
    );
  });

  describe('WHEN the trimmed description contains 5,000 Unicode code points', () => {
    it('SHOULD return the trimmed description', () => {
      const description = '🚀'.repeat(5000);
      const result = DailyDescriptionVO.create({ value: ` ${description} ` });

      expect(result.value?.value).toBe(description);
    });
  });

  describe('WHEN the trimmed description contains more than 5,000 Unicode code points', () => {
    it('SHOULD return a description error', () => {
      const result = DailyDescriptionVO.create({ value: '🚀'.repeat(5001) });

      expect(result.error).toMatchObject({
        code: ErrorCodeEnum.DAILY_DESCRIPTION_TOO_LONG,
        field: 'description',
      });
    });
  });
});
