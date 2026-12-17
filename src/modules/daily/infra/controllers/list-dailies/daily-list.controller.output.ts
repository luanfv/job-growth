import { ApiProperty } from '@nestjs/swagger';
import type {
  ListDailiesServiceItemOutput,
  ListDailiesServiceOutput,
} from '../../../application/list-dailies/list-dailies.service.output.ts';
import {
  BRAZILIAN_DATE_PATTERN,
  formatBrazilianDate,
} from '../brazilian-date.ts';

class DailyListItemControllerOutput {
  @ApiProperty({ format: 'uuid' }) readonly id: string;
  @ApiProperty({ pattern: BRAZILIAN_DATE_PATTERN, example: '16/12/2026' })
  readonly date: string;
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

  constructor(data: ListDailiesServiceItemOutput) {
    this.id = data.id;
    this.date = formatBrazilianDate(data.date);
    this.rating = data.rating;
    this.description = data.description;
    this.created_at = data.createdAt.toISOString();
    this.updated_at = data.updatedAt.toISOString();
  }
}

export class DailyListControllerOutput {
  @ApiProperty({
    pattern: BRAZILIAN_DATE_PATTERN,
    example: '13/12/2026',
    description: 'Domingo da semana consultada, inclusive.',
  })
  readonly start_date: string;

  @ApiProperty({
    pattern: BRAZILIAN_DATE_PATTERN,
    example: '16/12/2026',
    description:
      'Sábado da semana passada consultada ou hoje na semana atual, inclusive.',
  })
  readonly end_date: string;

  @ApiProperty({
    type: [DailyListItemControllerOutput],
    description:
      'Registros em ordem decrescente de data de trabalho. A lista pode estar vazia.',
    maxItems: 7,
  })
  readonly dailies: DailyListItemControllerOutput[];

  constructor(output: ListDailiesServiceOutput) {
    this.start_date = formatBrazilianDate(output.startDate);
    this.end_date = formatBrazilianDate(output.endDate);
    this.dailies = output.dailies.map(
      (daily) => new DailyListItemControllerOutput(daily),
    );
  }
}
