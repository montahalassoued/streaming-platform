import { NotFoundException } from "@nestjs/common";
import { SubscriptionsService } from "./subscriptions.service";

describe("SubscriptionsService", () => {
  const subscriptionRepo = {
    findOne: jest.fn(),
    findBy: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
  };
  const streamerRepo = { findOneBy: jest.fn() };
  let service: SubscriptionsService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new SubscriptionsService(
      subscriptionRepo as never,
      streamerRepo as never,
    );
  });

  it("creates a one-month subscription for a streamer", async () => {
    streamerRepo.findOneBy
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: "streamer-1", userId: "u-stream" });
    subscriptionRepo.findOne.mockResolvedValue(null);
    const sub = { id: "sub-1", userId: "u-1", streamerId: "streamer-1" };
    subscriptionRepo.create.mockImplementation((value) => ({
      ...value,
      id: "sub-1",
    }));
    subscriptionRepo.save.mockResolvedValue(sub);
    await expect(
      service.subscribeToStreamer("u-1", "u-stream"),
    ).resolves.toEqual(sub);
  });

  it("throws when streamer does not exist", async () => {
    streamerRepo.findOneBy.mockResolvedValue(null);
    await expect(
      service.subscribeToStreamer("u-1", "missing"),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it("extends an existing active subscription", async () => {
    const future = new Date(Date.now() + 86400000);
    streamerRepo.findOneBy.mockResolvedValue({
      id: "streamer-1",
      userId: "u-stream",
    });
    const existing = {
      id: "sub-1",
      userId: "u-1",
      streamerId: "wrong",
      expiresAt: future,
    };
    subscriptionRepo.findOne.mockResolvedValue(existing);
    subscriptionRepo.save.mockImplementation(async (value) => value);
    const result = await service.subscribeToStreamer("u-1", "streamer-1");
    expect(result.streamerId).toBe("streamer-1");
    expect(result.expiresAt.getTime()).toBeGreaterThan(future.getTime());
  });

  it("lists subscriptions for a user", async () => {
    subscriptionRepo.findBy.mockResolvedValue([{ id: "sub-1" }]);
    await expect(service.getUserSubscriptions("u-1")).resolves.toEqual([
      { id: "sub-1" },
    ]);
  });
});
