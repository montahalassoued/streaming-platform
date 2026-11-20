import { ForbiddenException, NotFoundException } from "@nestjs/common";
import { StreamerService } from "./streamer.service";

describe("StreamerService", () => {
  const streamRepo = { findBy: jest.fn(), findOneBy: jest.fn() };
  const donationRepo = { createQueryBuilder: jest.fn() };
  const followRepo = { find: jest.fn() };
  const chatRepo = { findOneBy: jest.fn(), save: jest.fn() };
  const streamerRepo = { findOneBy: jest.fn(), save: jest.fn() };
  const redis = { publish: jest.fn() };
  let service: StreamerService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new StreamerService(
      streamRepo as never,
      donationRepo as never,
      followRepo as never,
      chatRepo as never,
      streamerRepo as never,
      redis as never,
    );
  });

  it("throws for a user who is not a streamer", async () => {
    streamerRepo.findOneBy.mockResolvedValue(null);
    await expect(service.getStreamerByUser("u-1")).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it("returns an empty donation page when the streamer has no streams", async () => {
    streamerRepo.findOneBy.mockResolvedValue({ id: "streamer-1" });
    streamRepo.findBy.mockResolvedValue([]);
    await expect(service.getDonationsReceived("u-1")).resolves.toEqual({
      data: [],
      meta: {
        total: 0,
        page: 1,
        limit: 20,
        totalPages: 0,
        hasNextPage: false,
        hasPrevPage: false,
      },
    });
  });

  it("updates channel settings and publishes the update", async () => {
    const streamer = { id: "streamer-1", userId: "u-1", bio: "Before" };
    streamerRepo.findOneBy.mockResolvedValue(streamer);
    streamerRepo.save.mockImplementation(async (value) => value);
    await expect(
      service.updateChannelSettings("u-1", { channelDescription: "After" }),
    ).resolves.toEqual(expect.objectContaining({ bio: "After" }));
    expect(redis.publish).toHaveBeenCalledWith("streamer.settings.updated", {
      streamerId: "streamer-1",
    });
  });

  it("prevents deleting chat from another streamer stream", async () => {
    chatRepo.findOneBy.mockResolvedValue({ id: "m-1", streamId: "s-1" });
    streamRepo.findOneBy.mockResolvedValue({
      id: "s-1",
      streamerId: "other-streamer",
    });
    streamerRepo.findOneBy.mockResolvedValue({
      id: "streamer-1",
      userId: "u-1",
    });
    await expect(
      service.deleteChatMessage("u-1", "m-1"),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
