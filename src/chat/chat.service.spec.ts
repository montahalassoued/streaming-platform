import { ForbiddenException, NotFoundException } from "@nestjs/common";
import { ChatService } from "./chat.service";

describe("ChatService", () => {
  const chatRepo = {
    find: jest.fn(),
    findOneBy: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  };
  const userRepo = { findOneBy: jest.fn() };
  let service: ChatService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new ChatService(chatRepo as never, userRepo as never);
  });

  it("maps stream messages to public user fields", async () => {
    chatRepo.find.mockResolvedValue([
      {
        id: "m-1",
        content: "hello",
        user: { id: "u-1", username: "bob", passwordHash: "secret" },
      },
    ]);
    await expect(service.findByStreamId("stream-1")).resolves.toEqual([
      expect.objectContaining({ user: { id: "u-1", username: "bob" } }),
    ]);
  });

  it("creates a chat message with a default deleted state", async () => {
    const message = { id: "m-1", isDeleted: false };
    chatRepo.create.mockReturnValue(message);
    chatRepo.save.mockResolvedValue(message);
    await expect(
      service.create({ streamId: "s-1", userId: "u-1", content: "hi" }),
    ).resolves.toEqual(message);
  });

  it("rejects moderation for missing messages and unauthorized users", async () => {
    chatRepo.findOneBy.mockResolvedValueOnce(null);
    await expect(
      service.moderateMessage("missing", "u-1"),
    ).rejects.toBeInstanceOf(NotFoundException);

    chatRepo.findOneBy.mockResolvedValueOnce({
      id: "m-1",
      userId: "u-2",
      isDeleted: false,
    });
    userRepo.findOneBy.mockResolvedValue({ id: "u-1", isAdmin: false });
    await expect(service.moderateMessage("m-1", "u-1")).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it("allows an admin to moderate a message", async () => {
    const message = { id: "m-1", userId: "u-2", isDeleted: false };
    chatRepo.findOneBy.mockResolvedValue(message);
    userRepo.findOneBy.mockResolvedValue({ id: "u-1", isAdmin: true });
    chatRepo.save.mockImplementation(async (value) => value);
    await expect(service.moderateMessage("m-1", "u-1")).resolves.toEqual(
      expect.objectContaining({ isDeleted: true }),
    );
  });
});
