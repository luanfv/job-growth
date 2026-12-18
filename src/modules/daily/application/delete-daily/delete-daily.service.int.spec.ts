import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';
import { Test, type TestingModule } from '@nestjs/testing';
import { ErrorCodeEnum } from '../../../../shared/error-code.enum.ts';
import { Result } from '../../../../shared/result.ts';
import { DailyRepository } from '../daily.repository.ts';
import { DeleteDailyServiceInput } from './delete-daily.service.input.ts';
import { DeleteDailyService } from './delete-daily.service.ts';

describe('DeleteDailyService integration tests', () => {
  const id = 'a8c7b61c-24c0-4c1d-91d9-9ea07dad623e';
  const deleteById = jest.fn<DailyRepository['deleteById']>();
  let module: TestingModule;
  let service: DeleteDailyService;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      providers: [
        DeleteDailyService,
        { provide: DailyRepository, useValue: { deleteById } },
      ],
    }).compile();
    service = module.get(DeleteDailyService);
  });

  beforeEach(() => {
    deleteById.mockReset();
  });
  afterAll(() => module?.close());

  describe('WHEN the repository deletes the Daily', () => {
    it('SHOULD confirm the deletion requested for that UUID', async () => {
      deleteById.mockResolvedValueOnce(Result.success(true));

      const result = await service.execute(new DeleteDailyServiceInput(id));

      expect({ result, calls: deleteById.mock.calls }).toEqual({
        result: Result.success(undefined),
        calls: [[id]],
      });
    });
  });

  describe('WHEN no row matches the UUID', () => {
    it('SHOULD return the Daily not found error', async () => {
      deleteById.mockResolvedValueOnce(Result.success(false));

      const result = await service.execute(new DeleteDailyServiceInput(id));

      expect(result).toEqual(
        Result.failure({
          code: ErrorCodeEnum.DAILY_NOT_FOUND,
          message: 'Daily não encontrada.',
        }),
      );
    });
  });

  describe('WHEN the repository reports a failure', () => {
    it('SHOULD propagate the error', async () => {
      const error = { message: 'Persistence failure' };
      deleteById.mockResolvedValueOnce(Result.failure(error));

      const result = await service.execute(new DeleteDailyServiceInput(id));

      expect(result).toEqual(Result.failure(error));
    });
  });
});
