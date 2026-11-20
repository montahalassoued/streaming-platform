import { NotFoundException } from "@nestjs/common";
import { VodsService } from "./vods.service";

describe("VodsService", () => {
  const vodRepo = {
    find: jest.fn(),
    findOne: jest.fn(),
    findOneBy: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    remove: jest.fn(),
  };
  const streamRepo = { findOneBy: jest.fn() };
  let service: VodsService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new VodsService(vodRepo as never, streamRepo as never);
  });

  it("throws when the requested VOD is missing", async () => {
    vodRepo.findOne.mockResolvedValue(null);
    await expect(service.findOne("missing")).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it("creates a public VOD for an existing stream", async () => {
    streamRepo.findOneBy.mockResolvedValue({ id: "s-1" });
    const vod = {
      id: "v-1",
      streamId: "s-1",
      title: "Recording",
      isPublic: true,
    };
    vodRepo.create.mockReturnValue(vod);
    vodRepo.save.mockResolvedValue(vod);
    await expect(
      service.create({
        streamId: "s-1",
        title: "Recording",
        videoUrl: "https://video",
        thumbnailUrl: "https://thumb",
        durationSeconds: 100,
      }),
    ).resolves.toEqual(vod);
  });

  it("rejects VOD creation for an unknown stream", async () => {
    streamRepo.findOneBy.mockResolvedValue(null);
    await expect(
      service.create({
        streamId: "missing",
        title: "x",
        videoUrl: "x",
        thumbnailUrl: "x",
        durationSeconds: 1,
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it("updates and removes an existing VOD", async () => {
    const vod = { id: "v-1", title: "Before", isPublic: true };
    vodRepo.findOneBy.mockResolvedValue(vod);
    vodRepo.save.mockImplementation(async (value) => value);
    await expect(
      service.update("v-1", { title: "After", isPublic: false }),
    ).resolves.toEqual(
      expect.objectContaining({ title: "After", isPublic: false }),
    );
    vodRepo.remove.mockResolvedValue(vod);
    await expect(service.remove("v-1")).resolves.toEqual(vod);
  });
});
