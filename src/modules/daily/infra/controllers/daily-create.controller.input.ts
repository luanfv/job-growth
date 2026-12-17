import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class DailyCreateControllerInput {
  @ApiProperty({
    example: '16/12/2026',
    pattern: '^\\d{2}/\\d{2}/\\d{4}$',
    description:
      'Data válida no formato DD/MM/YYYY. Aceita hoje e os seis dias anteriores em America/Sao_Paulo.',
  })
  date: string;

  @ApiProperty({
    enum: ['AWFUL', 'BAD', 'OK', 'GOOD', 'AWESOME'],
    example: 'GOOD',
    description:
      'Percepção pessoal do usuário, sem cálculo automático ou valor padrão. AWFUL: Péssimo, muito negativo; BAD: Ruim, predominantemente negativo; OK: Regular, neutro ou equilibrado; GOOD: Bom, predominantemente positivo; AWESOME: Excelente, muito positivo. Remove espaços externos e converte para maiúsculas antes de validar.',
  })
  rating: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    maxLength: 5000,
    example: 'Concluí a integração.',
    description:
      'Texto simples, até 5.000 caracteres Unicode após remover espaços externos. Preserva quebras de linha internas. Ausente, null ou vazio vira null.',
  })
  description?: string | null;
}
