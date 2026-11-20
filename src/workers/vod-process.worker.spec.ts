import { VodProcessWorker } from "./vod-process.worker";

describe("VodProcessWorker", () => {
  const redis = { isEnabled: true, subscribe: jest.fn() };
  const vodRepo = { findOneBy: jest.fn(), create: jest.fn(), save: jest.fn() };
  const streamRepo = { findOneBy: jest.fn() };
  let worker: VodProcessWorker;

  beforeEach(() => {
    jest.clearAllMocks();
    worker = new VodProcessWorker(
      redis as never,
      vodRepo as never,
      streamRepo as never,
    );
  });

  it("skips payloads without a stream id", async () => {
    await (worker as any).handleVodProcess({});
    expect(streamRepo.findOneBy).not.toHaveBeenCalled();
  });

  it("skips payloads for unknown streams", async () => {
    streamRepo.findOneBy.mockResolvedValue(null);
    await (worker as any).handleVodProcess({ streamId: "missing" });
    expect(vodRepo.save).not.toHaveBeenCalled();
  });

  it("updates an existing VOD with duration and HLS URL", async () => {
    streamRepo.findOneBy.mockResolvedValue({
      id: "s-1",
      title: "Stream",
      hlsUrl: "https://hls",
      startedAt: new Date("2026-01-01T00:00:00Z"),
      endedAt: new Date("2026-01-01T00:01:30Z"),
    });
    const existing = {
      streamId: "s-1",
      videoUrl: "old",
      isPublic: false,
      durationSeconds: 0,
    };
    vodRepo.findOneBy.mockResolvedValue(existing);
    vodRepo.save.mockImplementation(async (value) => value);
    await (worker as any).handleVodProcess({ streamId: "s-1" });
    expect(existing).toEqual(
      expect.objectContaining({
        videoUrl: "https://hls",
        isPublic: true,
        durationSeconds: 90,
      }),
    );
  });

  it("creates a VOD when none exists", async () => {
    streamRepo.findOneBy.mockResolvedValue({
      id: "s-1",
      title: "Stream",
      hlsUrl: "https://hls",
      startedAt: null,
      endedAt: null,
    });
    vodRepo.findOneBy.mockResolvedValue(null);
    vodRepo.create.mockImplementation((value) => value);
    vodRepo.save.mockImplementation(async (value) => value);
    await (worker as any).handleVodProcess({ streamId: "s-1" });
    expect(vodRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        streamId: "s-1",
        title: "Stream",
        isPublic: true,
        durationSeconds: 0,
      }),
    );
  });

  it("subscribes to the VOD queue during module initialization", () => {
    redis.subscribe.mockResolvedValue(() => {});
    worker.onModuleInit();
    expect(redis.subscribe).toHaveBeenCalledWith(
      "vod.process",
      expect.any(Function),
    );
  });
});
