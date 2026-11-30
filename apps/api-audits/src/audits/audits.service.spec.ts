import { AuditsService } from './audits.service';

describe('AuditsService', () => {
  const buildQueryBuilder = (result: unknown[] = []) => ({
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    skip: jest.fn().mockReturnThis(),
    take: jest.fn().mockReturnThis(),
    getManyAndCount: jest.fn().mockResolvedValue([result, result.length]),
    getMany: jest.fn().mockResolvedValue(result),
    getCount: jest.fn().mockResolvedValue(result.length),
  });

  it('forces JSON format and persists pending request', async () => {
    const dataSource = { query: jest.fn().mockResolvedValue([]) };
    const auditLogRepository = {
      createQueryBuilder: jest.fn().mockReturnValue(buildQueryBuilder()),
    };
    const saved = {
      id: 'request-1',
      organizationId: 'org-1',
      requestType: 'CUSTOM',
      status: 'PENDING',
      format: 'JSON',
      filters: {},
      requestedBy: { id: 'actor-1' },
      createdAt: new Date(),
      retryCount: 0,
    };
    const auditRequestRepository = {
      create: jest.fn().mockImplementation((input) => input),
      save: jest.fn().mockResolvedValue(saved),
      findOneOrFail: jest.fn().mockResolvedValue(saved),
    };
    const service = new AuditsService(
      dataSource as never,
      auditLogRepository as never,
      auditRequestRepository as never,
      {} as never,
      {} as never,
      {} as never,
    );

    await service.createRequest(
      'org-1',
      { id: 'actor-1', email: 'actor@test.com' } as never,
      { format: 'CSV', requestType: 'CUSTOM' },
    );

    expect(auditRequestRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({
        format: 'JSON',
        status: 'PENDING',
      }),
    );
  });

  it('requeues failed claimed requests with incremented retry count', async () => {
    const queryBuilder = {
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockRejectedValue(new Error('boom')),
    };
    const auditLogRepository = {
      createQueryBuilder: jest.fn().mockReturnValue(queryBuilder),
    };
    const auditRequestRepository = {
      update: jest.fn().mockResolvedValue(undefined),
      findOne: jest.fn().mockResolvedValue({
        id: 'request-2',
        retryCount: 0,
        startedAt: new Date(),
      }),
    };

    const service = new AuditsService(
      { query: jest.fn().mockResolvedValue([]) } as never,
      auditLogRepository as never,
      auditRequestRepository as never,
      {} as never,
      {} as never,
      {} as never,
    );

    await (service as any).processClaimedRequest({
      id: 'request-2',
      organizationId: 'org-1',
      status: 'RUNNING',
      format: 'JSON',
      filters: {},
    });

    expect(auditRequestRepository.update).toHaveBeenCalledWith(
      'request-2',
      expect.objectContaining({
        status: 'PENDING',
        retryCount: 1,
      }),
    );
  });

  it('keeps the request worker alive when a tick fails, such as before migrations run', async () => {
    const dataSource = {
      query: jest.fn().mockRejectedValue(new Error('relation "audit_requests" does not exist')),
    };
    const service = new AuditsService(
      dataSource as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    );
    const logError = jest
      .spyOn((service as any).logger, 'error')
      .mockImplementation(() => undefined);

    await expect((service as any).runRequestWorkerTick()).resolves.toBeUndefined();

    expect(logError).toHaveBeenCalledWith(expect.stringContaining('audit_requests'));
    expect((service as any).workerTickInProgress).toBe(false);
  });
});
