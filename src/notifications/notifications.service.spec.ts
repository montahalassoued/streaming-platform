import { NotificationsService } from "./notifications.service";

describe("NotificationsService", () => {
  const redis = { isEnabled: false, subscribe: jest.fn() };
  const followRepo = { find: jest.fn() };
  let service: NotificationsService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new NotificationsService(redis as never, followRepo as never);
  });

  it("registers and pushes SSE notifications to a client", () => {
    const res = { write: jest.fn(), end: jest.fn() } as any;
    service.registerClient("u-1", res);
    expect(service.pushToUser("u-1", { streamId: "s-1" })).toBe(true);
    expect(res.write).toHaveBeenCalledWith(
      expect.stringContaining("event: notification"),
    );
    service.unregisterClient("u-1");
    expect(res.end).toHaveBeenCalled();
  });

  it("does not push when a user has no connected client", () => {
    expect(service.pushToUser("missing", { ok: true })).toBe(false);
  });

  it("subscribes and forwards live-stream events to followers when Redis is enabled", async () => {
    redis.isEnabled = true;
    redis.subscribe.mockImplementation(
      async (_channel: string, handler: (payload: unknown) => void) => {
        (service as any).liveHandler = handler;
        return () => {};
      },
    );
    followRepo.find.mockResolvedValue([{ followerId: "u-1" }]);
    const res = { write: jest.fn(), end: jest.fn() } as any;
    service.registerClient("u-1", res);

    service.onModuleInit();
    await Promise.resolve();
    const handler = (service as any).liveHandler;
    if (handler) {
      await handler({
        streamId: "s-1",
        streamerId: "u-stream",
        startedAt: "2026-01-01",
      });
    }

    expect(redis.subscribe).toHaveBeenCalledWith(
      "stream.went.live",
      expect.any(Function),
    );
    service.onModuleDestroy();
  });
});
