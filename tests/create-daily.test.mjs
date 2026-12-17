import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CreateDailyService } from '../dist/modules/daily/application/create-daily.service.js';
import { CreateDailyServiceOutput } from '../dist/modules/daily/application/create-daily.service.output.js';
import { DailyError } from '../dist/modules/daily/domain/daily.error.js';
import { ErrorCodeEnum } from '../dist/shared/error-code.enum.js';
import { Result } from '../dist/shared/result.js';

const input = { date: '2026-12-15', rating: 'GOOD', description: null };

function freezeTime(context) {
  context.mock.timers.enable({
    apis: ['Date'],
    now: new Date('2026-12-16T02:30:00.000Z'),
  });
}

test('Result preserves values, nullable successes and error identity', () => {
  for (const value of [{ id: 'daily' }, null, undefined]) {
    const result = Result.success(value);
    assert.ok(result instanceof Result);
    assert.equal(result.kind, 'success');
    assert.equal(result.value, value);
    assert.equal(result.error, null);
  }
  const error = new DailyError('Failed');
  const result = Result.failure(error);
  assert.ok(result instanceof Result);
  assert.equal(result.kind, 'failure');
  assert.equal(result.value, null);
  assert.equal(result.error, error);
});

test('creates an output using the Sao Paulo calendar at the UTC date boundary', async (context) => {
  freezeTime(context);
  let saved;
  const service = new CreateDailyService({
    async insert(daily) {
      saved = daily;
      return Result.success(undefined);
    },
  });
  const result = await service.execute(input);
  assert.equal(result.kind, 'success');
  assert.ok(result.value instanceof CreateDailyServiceOutput);
  assert.equal(result.value.id, saved.id);
  assert.equal(result.value.date, input.date);
  assert.equal(
    result.value.createdAt.toISOString(),
    '2026-12-16T02:30:00.000Z',
  );
});

test('rejects tomorrow in Sao Paulo without persisting', async (context) => {
  freezeTime(context);
  const service = new CreateDailyService({
    async insert() {
      assert.fail('Invalid daily must not be persisted');
    },
  });
  const result = await service.execute({ ...input, date: '2026-12-16' });
  assert.equal(result.kind, 'failure');
  assert.equal(result.error.code, ErrorCodeEnum.DAILY_DATE_OUT_OF_RANGE);
});

test('propagates the repository failure with the same error', async (context) => {
  freezeTime(context);
  const error = new DailyError(
    'Já existe uma Daily para esta data.',
    ErrorCodeEnum.DAILY_DATE_ALREADY_EXISTS,
  );
  const service = new CreateDailyService({
    async insert() {
      return Result.failure(error);
    },
  });
  const result = await service.execute(input);
  assert.equal(result.kind, 'failure');
  assert.equal(result.error, error);
});

test('propagates unexpected repository exceptions', async (context) => {
  freezeTime(context);
  const error = new Error('Unexpected persistence failure');
  const service = new CreateDailyService({
    async insert() {
      throw error;
    },
  });
  await assert.rejects(service.execute(input), (thrown) => thrown === error);
});
