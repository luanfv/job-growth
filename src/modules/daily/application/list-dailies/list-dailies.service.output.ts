export class ListDailiesServiceItemOutput {
  readonly id: string;
  readonly date: string;
  readonly rating: string;
  readonly description: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;

  constructor(data: {
    id: string;
    date: string;
    rating: string;
    description: string | null;
    createdAt: Date;
    updatedAt: Date;
  }) {
    this.id = data.id;
    this.date = data.date;
    this.rating = data.rating;
    this.description = data.description;
    this.createdAt = data.createdAt;
    this.updatedAt = data.updatedAt;
  }
}

export class ListDailiesServiceOutput {
  constructor(
    readonly startDate: string,
    readonly endDate: string,
    readonly dailies: ListDailiesServiceItemOutput[],
  ) {}
}
