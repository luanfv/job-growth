import type { DailyRecord } from '../daily.repository.ts';

export class EditDailyServiceOutput {
  readonly id: string;
  readonly date: string;
  readonly rating: string;
  readonly description: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;

  constructor(data: DailyRecord) {
    this.id = data.id;
    this.date = data.date;
    this.rating = data.rating;
    this.description = data.description;
    this.createdAt = data.createdAt;
    this.updatedAt = data.updatedAt;
  }
}
