export class EditDailyServiceInput {
  readonly id: string;
  readonly date?: string;
  readonly rating?: string;
  readonly description?: string | null;

  constructor(data: {
    id: string;
    date?: string;
    rating?: string;
    description?: string | null;
  }) {
    this.id = data.id;
    this.date = data.date;
    this.rating = data.rating;
    this.description = data.description;
  }
}
