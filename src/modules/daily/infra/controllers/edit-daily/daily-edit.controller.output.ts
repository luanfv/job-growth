import { ApiProperty } from '@nestjs/swagger';
import type { EditDailyServiceOutput } from '../../../application/edit-daily/edit-daily.service.output.ts';
import {
  BRAZILIAN_DATE_PATTERN,
  formatBrazilianDate,
} from '../brazilian-date.ts';

export class DailyEditControllerOutput {
  @ApiProperty({
    format: 'uuid',
    example: 'a8c7b61c-24c0-4c1d-91d9-9ea07dad623e',
  })
  readonly id: string;
  @ApiProperty({ pattern: BRAZILIAN_DATE_PATTERN, example: '10/01/2026' })
  readonly date: string;
  @ApiProperty({
    enum: ['AWFUL', 'BAD', 'OK', 'GOOD', 'AWESOME'],
    example: 'GOOD',
  })
  readonly rating: string;
  @ApiProperty({
    type: String,
    nullable: true,
    example: 'Revisei duas entregas.',
  })
  readonly description: string | null;
  @ApiProperty({
    format: 'date-time',
    example: '2026-01-08T01:00:00.000Z',
    description:
      'Instante UTC da criação e referência imutável da janela de edição.',
  })
  readonly created_at: string;
  @ApiProperty({
    format: 'date-time',
    example: '2026-02-15T15:00:00.000Z',
    description: 'Instante UTC da última alteração efetiva.',
  })
  readonly updated_at: string;

  constructor(data: EditDailyServiceOutput) {
    this.id = data.id;
    this.date = formatBrazilianDate(data.date);
    this.rating = data.rating;
    this.description = data.description;
    this.created_at = data.createdAt.toISOString();
    this.updated_at = data.updatedAt.toISOString();
  }
}
