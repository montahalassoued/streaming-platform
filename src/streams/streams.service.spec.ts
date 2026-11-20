import { ForbiddenException, NotFoundException } from "@nestjs/common";
import { StreamsService } from "./streams.service";

describe("StreamsService", () => {
  const streamRepo = {
    findOne: jest.fn(),
    findOneBy: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    remove: jest.fn(),
    createQueryBuilder: jest.fn(),
  };
  const streamerRepo = { findOneBy: jest.fn() };
  const categoryRepo = {};
  const redis = {
    getViewerCount: jest.fn(),
    publish: jest.fn(),
    incrementViewerCount: jest.fn(),
    decrementViewerCount: jest.fn(),
  };
  let service: StreamsService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new StreamsService(
      streamRepo as never,
      streamerRepo as never,
      categoryRepo as never,
      redis as never,
    );
  });

  it("returns live streams sorted by Redis viewer count", async () => {
    const qb = {
      andWhere: jest.fn(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue([{ id: "a" }, { id: "b" }]),
      where: jest.fn().mockReturnThis(),
      leftJoinAndSelect: jest.fn().mockReturnThis(),
    };
    streamRepo.createQueryBuilder.mockReturnValue(qb);
    redis.getViewerCount.mockResolvedValueOnce(2).mockResolvedValueOnce(10);
    await expect(service.getLiveStreams()).resolves.toEqual([
      { id: "b", viewerCount: 10 },
      { id: "a", viewerCount: 2 },
    ]);
  });

  it("creates a stream only for an existing streamer", async () => {
    streamerRepo.findOneBy.mockResolvedValue({
      id: "streamer-1",
      userId: "u-1",
    });
    streamRepo.findOneBy.mockResolvedValue(null);
    const stream = { id: "stream-1", streamerId: "streamer-1" };
    streamRepo.create.mockReturnValue(stream);
    streamRepo.save.mockResolvedValue(stream);
    await expect(
      service.createStream("u-1", { title: "My stream" } as never),
    ).resolves.toEqual(stream);
  });

  it("rejects missing streamers, duplicate streams, and non-owner updates", async () => {
    streamerRepo.findOneBy.mockResolvedValue(null);
    await expect(
      service.createStream("u-1", { title: "x" } as never),
    ).rejects.toBeInstanceOf(NotFoundException);

    streamerRepo.findOneBy.mockResolvedValue({ id: "streamer-1" });
    streamRepo.findOneBy.mockResolvedValue({ id: "existing" });
    await expect(
      service.createStream("u-1", { title: "x" } as never),
    ).rejects.toBeInstanceOf(ForbiddenException);

    streamRepo.findOne.mockResolvedValue({
      id: "s-1",
      streamer: { userId: "other" },
      isLive: false,
    });
    await expect(
      service.updateStream("s-1", "u-1", { title: "x" }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("marks stream life transitions and publishes events", async () => {
    const stream = {
      id: "s-1",
      streamer: { userId: "u-1" },
      isLive: false,
      title: "Old",
    };
    streamRepo.findOne.mockResolvedValue(stream);
    streamRepo.save.mockImplementation(async (value) => value);
    await expect(
      service.updateStream("s-1", "u-1", { isLive: true }),
    ).resolves.toEqual(
      expect.objectContaining({ isLive: true, startedAt: expect.any(Date) }),
    );
    expect(redis.publish).toHaveBeenCalledWith(
      "chat.system.message",
      expect.any(Object),
    );
  });

  it("returns invalid for an unknown stream key", async () => {
    streamerRepo.findOneBy.mockResolvedValue(null);
    await expect(service.verifyStreamKey("bad")).resolves.toEqual({
      valid: false,
    });
  });
});
