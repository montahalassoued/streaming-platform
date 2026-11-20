import { ConflictException, NotFoundException } from "@nestjs/common";
import { FollowsService } from "./follows.service";

describe("FollowsService", () => {
  const followRepo = {
    create: jest.fn(),
    save: jest.fn(),
    findOneBy: jest.fn(),
    findOne: jest.fn(),
    find: jest.fn(),
    createQueryBuilder: jest.fn(),
  };
  const userRepo = {};
  const streamerRepo = { findOneBy: jest.fn() };
  let service: FollowsService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new FollowsService(
      followRepo as never,
      userRepo as never,
      streamerRepo as never,
    );
  });

  it("prevents self-follow and unknown streamer follows", async () => {
    await expect(service.follow("u-1", "u-1")).rejects.toBeInstanceOf(
      ConflictException,
    );
    streamerRepo.findOneBy.mockResolvedValue(null);
    await expect(service.follow("u-1", "missing")).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it("creates a follow relationship", async () => {
    streamerRepo.findOneBy.mockResolvedValue({
      id: "streamer-1",
      userId: "u-stream",
    });
    const follow = { followerId: "u-1", streamerId: "u-stream" };
    followRepo.create.mockReturnValue(follow);
    followRepo.save.mockResolvedValue(follow);
    await expect(service.follow("u-1", "u-stream")).resolves.toEqual(follow);
  });

  it("maps duplicate database failures to ConflictException", async () => {
    streamerRepo.findOneBy.mockResolvedValue({
      id: "streamer-1",
      userId: "u-stream",
    });
    followRepo.create.mockReturnValue({
      followerId: "u-1",
      streamerId: "u-stream",
    });
    followRepo.save.mockRejectedValue(new Error("duplicate"));
    await expect(service.follow("u-1", "u-stream")).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it("soft-unfollows and reports is-following accurately", async () => {
    const follow = {
      followerId: "u-1",
      streamerId: "u-stream",
      deletedAt: null,
    };
    followRepo.findOneBy.mockResolvedValue(follow);
    followRepo.save.mockImplementation(async (value) => value);
    await expect(service.unfollow("u-1", "u-stream")).resolves.toEqual(
      expect.objectContaining({ deletedAt: expect.any(Date) }),
    );

    followRepo.findOne.mockResolvedValue({ deletedAt: null });
    await expect(service.isFollowing("u-1", "u-stream")).resolves.toBe(true);
  });

  it("filters soft-deleted followers and following rows", async () => {
    followRepo.find.mockResolvedValueOnce([
      { followerId: "u-1", deletedAt: null },
      { followerId: "u-2", deletedAt: new Date() },
    ]);
    await expect(service.getFollowers("u-stream")).resolves.toHaveLength(1);
  });
});
