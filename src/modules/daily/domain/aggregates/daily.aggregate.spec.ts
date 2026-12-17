import { describe, expect, it } from '@jest/globals';
import { ErrorCodeEnum } from '../../../../shared/error-code.enum.ts';
import { DailyAggregate } from './daily.aggregate.ts';
import { DailyDateVO } from '../vos/daily-date.vo.ts';
import { DailyDescriptionVO } from '../vos/daily-description.vo.ts';
import { DailyRatingVO } from '../vos/daily-rating.vo.ts';
import { DailyAggregateBuilder } from './daily.aggregate.test-builder.ts';

describe('DailyAggregate unit tests', () => {
  describe('create', () => {
    const input = {
      date: '2026-12-16',
      today: '2026-12-16',
      now: new Date('2026-12-17T01:00:00.000Z'),
      rating: 'GOOD',
    };

    describe('WHEN the date is within the allowed window', () => {
      it.each(['2026-12-10', '2026-12-16'])('SHOULD accept %s', (date) => {
        expect(
          new DailyAggregateBuilder()
            .withToday(input.today)
            .withDate(date)
            .build().date,
        ).toBe(date);
      });
    });

    describe('WHEN the date is outside the allowed window', () => {
      it.each(['2026-12-09', '2026-12-17'])('SHOULD reject %s', (date) => {
        const result = DailyAggregate.create({ ...input, date });

        expect(result.error?.code).toBe(ErrorCodeEnum.DAILY_DATE_OUT_OF_RANGE);
      });
    });

    describe('WHEN the description contains only whitespace', () => {
      it('SHOULD store a null description', () => {
        expect(
          new DailyAggregateBuilder().withDescription('   ').build()
            .description,
        ).toBeNull();
      });
    });

    describe('WHEN the description contains Unicode characters', () => {
      it('SHOULD accept 5,000 code points after trimming', () => {
        const description = '🚀'.repeat(5000);

        expect(
          new DailyAggregateBuilder()
            .withDescription(` ${description} `)
            .build().description,
        ).toBe(description);
      });

      it('SHOULD reject 5,001 code points', () => {
        const result = DailyAggregate.create({
          ...input,
          description: '🚀'.repeat(5001),
        });

        expect(result.error?.code).toBe(
          ErrorCodeEnum.DAILY_DESCRIPTION_TOO_LONG,
        );
      });
    });
  });

  describe('WHEN reconstructing a stored aggregate', () => {
    it('SHOULD keep the stored identity and description', () => {
      const original = new DailyAggregateBuilder()
        .withRating('AWESOME')
        .build();
      const date = DailyDateVO.create({ value: original.date });
      const rating = DailyRatingVO.create({ value: original.rating });
      const description = DailyDescriptionVO.create({
        value: original.description,
      });
      if (date.kind === 'failure') throw date.error;
      if (rating.kind === 'failure') throw rating.error;
      if (description.kind === 'failure') throw description.error;
      const restored = new DailyAggregate({
        id: original.id,
        date: date.value,
        rating: rating.value,
        description: description.value,
        createdAt: original.createdAt.getTime(),
        updatedAt: original.updatedAt.getTime(),
      });

      expect(restored).toMatchObject({
        id: original.id,
        description: original.description,
      });
    });
  });

  describe('WHEN a caller mutates the returned creation date', () => {
    it('SHOULD preserve the creation timestamp', () => {
      const now = new Date('2026-12-16T15:00:00.000Z');
      const daily = new DailyAggregateBuilder().withNow(now).build();
      daily.createdAt.setUTCFullYear(2000);

      expect(daily.createdAt).toEqual(now);
    });
  });
});
