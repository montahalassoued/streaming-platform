import { NotFoundException } from "@nestjs/common";
import { UsersService } from "./users.service";

describe("UsersService", () => {
  const usersRepo = {
    find: jest.fn(),
    findOneBy: jest.fn(),
    save: jest.fn(),
    create: jest.fn(),
    remove: jest.fn(),
  };
  const followRepo = {
    countBy: jest.fn(),
  };
  const donationRepo = {};
  const subscriptionRepo = {};
  const streamerRepo = {
    findOneBy: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
  };

  let service: UsersService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new UsersService(
      usersRepo as never,
      followRepo as never,
      donationRepo as never,
      subscriptionRepo as never,
      streamerRepo as never,
    );
  });

  it("removes password hashes from the user list", async () => {
    usersRepo.find.mockResolvedValue([
      {
        id: "user-1",
        username: "user",
        passwordHash: "hashed-password",
      },
    ]);

    await expect(service.findAll()).resolves.toEqual([
      {
        id: "user-1",
        username: "user",
      },
    ]);
  });

  it("throws when a requested user does not exist", async () => {
    usersRepo.findOneBy.mockResolvedValue(null);

    await expect(
      service.findByIdOrThrow("missing-user"),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it("builds a public profile with follower and following counts", async () => {
    usersRepo.findOneBy.mockResolvedValue({
      id: "user-1",
      username: "streamer",
      name: "Streamer",
      createdAt: new Date("2026-01-01"),
    });
    followRepo.countBy.mockResolvedValueOnce(12).mockResolvedValueOnce(4);
    streamerRepo.findOneBy.mockResolvedValue({ userId: "user-1" });

    await expect(service.getProfile("streamer")).resolves.toEqual({
      id: "user-1",
      username: "streamer",
      name: "Streamer",
      isStreamer: true,
      createdAt: new Date("2026-01-01"),
      followerCount: 12,
      followingCount: 4,
    });
  });

  it("updates only the supplied profile fields", async () => {
    const user = {
      id: "user-1",
      name: "Before",
      email: "user@example.com",
    };
    usersRepo.findOneBy.mockResolvedValue(user);
    usersRepo.save.mockImplementation(async (value) => value);

    await expect(
      service.updateProfile("user-1", { name: "After" }),
    ).resolves.toEqual({
      id: "user-1",
      name: "After",
      email: "user@example.com",
    });
    expect(usersRepo.save).toHaveBeenCalledWith(user);
  });
});
