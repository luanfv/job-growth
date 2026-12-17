export class CreateDailyServiceInput {
  readonly date: string;
  readonly rating: string;
  readonly description: string | null;

  constructor(data: {
    date: string;
    rating: string;
    description: string | null;
  }) {
    this.date = data.date;
    this.rating = data.rating;
    this.description = data.description;
  }
}
