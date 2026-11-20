import { NotFoundException } from "@nestjs/common";
import { AdminService } from "./admin.service";

describe("AdminService", () => {
  const usersService = {
    findAll: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
  };
  let service: AdminService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new AdminService(usersService as never);
  });

  it("delegates user listing", async () => {
    usersService.findAll.mockResolvedValue([{ id: "u-1" }]);
    await expect(service.listUsers()).resolves.toEqual([{ id: "u-1" }]);
  });

  it("throws when setting admin state for an unknown user", async () => {
    usersService.findOne.mockResolvedValue(null);
    await expect(service.setAdmin("missing", true)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it("updates a known user's admin state", async () => {
    usersService.findOne.mockResolvedValue({ id: "u-1", isAdmin: false });
    usersService.update.mockResolvedValue({ id: "u-1", isAdmin: true });
    await expect(service.setAdmin("u-1", true)).resolves.toEqual({
      id: "u-1",
      isAdmin: true,
    });
    expect(usersService.update).toHaveBeenCalledWith("u-1", { isAdmin: true });
  });
});
