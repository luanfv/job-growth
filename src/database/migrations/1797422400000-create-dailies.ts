import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateDailies1797422400000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE dailies (
      id uuid PRIMARY KEY,
      date date NOT NULL,
      rating varchar(7) NOT NULL,
      description text,
      created_at timestamptz NOT NULL,
      updated_at timestamptz NOT NULL,
      CONSTRAINT uq_dailies_date UNIQUE (date),
      CONSTRAINT ck_dailies_rating CHECK (rating IN ('AWFUL', 'BAD', 'OK', 'GOOD', 'AWESOME')),
      CONSTRAINT ck_dailies_description_length CHECK (description IS NULL OR char_length(description) <= 5000)
    )`);
    await queryRunner.query(`CREATE FUNCTION protect_daily_created_at() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        IF NEW.created_at IS DISTINCT FROM OLD.created_at THEN
          RAISE EXCEPTION 'Daily creation reference is immutable' USING ERRCODE = '23514';
        END IF;
        RETURN NEW;
      END;
    $$`);
    await queryRunner.query(`CREATE TRIGGER tr_dailies_created_at BEFORE UPDATE ON dailies
      FOR EACH ROW EXECUTE FUNCTION protect_daily_created_at()`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE dailies');
    await queryRunner.query('DROP FUNCTION protect_daily_created_at()');
  }
}
