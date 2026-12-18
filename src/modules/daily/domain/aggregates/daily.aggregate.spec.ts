import { describe, expect, it } from '@jest/globals';
import { DailyAggregate } from './daily.aggregate.ts';
import { DailyErrorCodeEnum } from '../daily.error.ts';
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

        expect(result.error?.code).toBe(DailyErrorCodeEnum.DATE_OUT_OF_RANGE);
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
          DailyErrorCodeEnum.DESCRIPTION_TOO_LONG,
        );
      });
    });
  });

  describe('restore', () => {
    describe('WHEN the record has already been edited', () => {
      it('SHOULD preserve the stored record outside the creation window', () => {
        const record = {
          id: 'a8c7b61c-24c0-4c1d-91d9-9ea07dad623e',
          date: '2026-12-23',
          rating: 'AWESOME',
          description: 'Reviewed the plan',
          createdAt: new Date('2026-12-17T01:00:00.000Z'),
          updatedAt: new Date('2027-01-15T15:00:00.000Z'),
        };

        expect(DailyAggregate.restore(record).value).toMatchObject(record);
      });
    });
  });

  describe('edit', () => {
    const references = {
      createdOn: '2026-12-16',
      today: '2027-01-15',
      now: new Date('2027-01-15T15:00:00.000Z'),
    };

    describe('WHEN a partial edit changes a value', () => {
      it('SHOULD return the edited state without mutating the original', () => {
        const daily = new DailyAggregateBuilder().build();
        const result = daily.edit({ ...references, rating: ' ok ' });

        expect({ before: daily, after: result.value }).toMatchObject({
          before: { rating: 'GOOD', updatedAt: daily.createdAt },
          after: {
            id: daily.id,
            date: daily.date,
            rating: 'OK',
            description: daily.description,
            createdAt: daily.createdAt,
            updatedAt: references.now,
          },
        });
      });
    });

    describe('WHEN all provided values match after normalization', () => {
      it('SHOULD return the same aggregate', () => {
        const daily = new DailyAggregateBuilder().build();
        const result = daily.edit({ ...references, rating: ' good ' });

        expect(result.value).toBe(daily);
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
