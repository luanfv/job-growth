import { Check, Column, Entity, PrimaryColumn, Unique } from 'typeorm';

@Entity('dailies')
@Unique('uq_dailies_date', ['date'])
@Check(
  'ck_dailies_rating',
  "rating IN ('AWFUL', 'BAD', 'OK', 'GOOD', 'AWESOME')",
)
@Check(
  'ck_dailies_description_length',
  'description IS NULL OR char_length(description) <= 5000',
)
export class DailyEntity {
  @PrimaryColumn('uuid') id: string;
  @Column('date') date: string;
  @Column('varchar', { length: 7 }) rating: string;
  @Column('text', { nullable: true }) description: string | null;
  @Column({ type: 'timestamptz', name: 'created_at', update: false })
  createdAt: Date;
  @Column('timestamptz', { name: 'updated_at' }) updatedAt: Date;
}
