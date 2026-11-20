import { NotFoundException } from "@nestjs/common";
import { CategoriesService } from "./categories.service";

describe("CategoriesService", () => {
  const repo = {
    findAndCount: jest.fn(),
    findOne: jest.fn(),
    findOneBy: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    remove: jest.fn(),
  };
  let service: CategoriesService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new CategoriesService(repo as never);
  });

  it("returns a paginated category list", async () => {
    repo.findAndCount.mockResolvedValue([[{ id: "cat-1", name: "Games" }], 21]);

    await expect(
      service.findAll({ page: "2", limit: "10" }),
    ).resolves.toMatchObject({
      data: [{ id: "cat-1", name: "Games" }],
      meta: {
        total: 21,
        page: 2,
        limit: 10,
        totalPages: 3,
        hasNextPage: true,
        hasPrevPage: true,
      },
    });
  });

  it("throws for an unknown category", async () => {
    repo.findOne.mockResolvedValue(null);
    await expect(service.findOne("missing")).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it("creates and updates a category", async () => {
    const created = {
      id: "cat-1",
      name: "Games",
      slug: "games",
      parentId: null,
    };
    repo.create.mockReturnValue(created);
    repo.save.mockResolvedValue(created);
    await expect(
      service.create({ name: "Games", slug: "games" }),
    ).resolves.toEqual(created);

    const existing = { id: "cat-1", name: "Games", slug: "games" };
    repo.findOneBy.mockResolvedValue(existing);
    repo.save.mockImplementation(async (value) => value);
    await expect(service.update("cat-1", { name: "IRL" })).resolves.toEqual(
      expect.objectContaining({ name: "IRL" }),
    );
  });

  it("removes an existing category", async () => {
    const category = { id: "cat-1" };
    repo.findOneBy.mockResolvedValue(category);
    repo.remove.mockResolvedValue(category);
    await expect(service.remove("cat-1")).resolves.toEqual({ ok: true });
  });
});
