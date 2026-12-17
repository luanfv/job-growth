import { ApiProperty } from '@nestjs/swagger';
import { CreateDailyServiceOutput } from '../../application/create-daily.service.output.ts';

export class DailyCreateControllerOutput {
  @ApiProperty({ format: 'uuid' }) readonly id: string;
  @ApiProperty({ format: 'date', example: '2026-12-16' }) readonly date: string;
  @ApiProperty({ enum: ['AWFUL', 'BAD', 'OK', 'GOOD', 'AWESOME'] })
  readonly rating: string;
  @ApiProperty({ type: String, nullable: true }) readonly description:
    string | null;
  @ApiProperty({
    format: 'date-time',
    description: 'Instante UTC da criação e referência imutável do registro.',
  })
  readonly created_at: string;
  @ApiProperty({ format: 'date-time' }) readonly updated_at: string;

  constructor(data: CreateDailyServiceOutput) {
    this.id = data.id;
    this.date = data.date;
    this.rating = data.rating;
    this.description = data.description;
    this.created_at = data.createdAt.toISOString();
    this.updated_at = data.updatedAt.toISOString();
  }
}
