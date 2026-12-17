import { DailyAggregate } from './daily.aggregate.ts';

export class DailyAggregateBuilder {
  private readonly input: Parameters<typeof DailyAggregate.create>[0] = {
    date: '2026-12-16',
    today: '2026-12-16',
    now: new Date('2026-12-17T01:00:00.000Z'),
    rating: 'GOOD',
    description: 'Reviewed the plan',
  };

  withDate(date: string): this {
    this.input.date = date;
    return this;
  }

  withToday(today: string): this {
    this.input.today = today;
    return this;
  }

  withNow(now: Date): this {
    this.input.now = new Date(now.getTime());
    return this;
  }

  withRating(rating: string): this {
    this.input.rating = rating;
    return this;
  }

  withDescription(description: string | null): this {
    this.input.description = description;
    return this;
  }

  build(): DailyAggregate {
    const result = DailyAggregate.create(this.input);
    if (result.kind === 'failure') throw result.error;
    return result.value;
  }
}
