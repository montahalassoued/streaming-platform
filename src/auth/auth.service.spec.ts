import * as bcrypt from "bcrypt";
import { AuthService } from "./auth.service";

describe("AuthService", () => {
  const usersService = {
    findByEmail: jest.fn(),
  };
  const jwtService = {
    sign: jest.fn(),
  };
  const authEmailService = {};
  const usersRepo = {
    update: jest.fn(),
  };
  const emailVerificationTokens = {};
  const passwordResetTokens = {};

  let service: AuthService;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.JWT_SECRET = "test-jwt-secret";
    service = new AuthService(
      usersService as never,
      jwtService as never,
      authEmailService as never,
      usersRepo as never,
      emailVerificationTokens as never,
      passwordResetTokens as never,
    );
  });

  it("returns a safe user when the password is valid", async () => {
    const passwordHash = await bcrypt.hash("correct-password", 4);
    usersService.findByEmail.mockResolvedValue({
      id: "user-1",
      email: "user@example.com",
      username: "user",
      passwordHash,
      refreshTokenHash: "refresh-hash",
      refreshTokenExpiresAt: new Date(),
      isAdmin: false,
    });

    await expect(
      service.validateUser("user@example.com", "correct-password"),
    ).resolves.toEqual({
      id: "user-1",
      email: "user@example.com",
      username: "user",
      isAdmin: false,
    });
  });

  it("rejects an unknown user or an invalid password", async () => {
    usersService.findByEmail.mockResolvedValueOnce(null);
    await expect(
      service.validateUser("missing@example.com", "password"),
    ).resolves.toBeNull();

    usersService.findByEmail.mockResolvedValueOnce({
      passwordHash: await bcrypt.hash("correct-password", 4),
    });
    await expect(
      service.validateUser("user@example.com", "wrong-password"),
    ).resolves.toBeNull();
  });

  it("issues access and refresh tokens and stores only the refresh hash", async () => {
    jwtService.sign
      .mockReturnValueOnce("access-token")
      .mockReturnValueOnce("refresh-token");
    usersRepo.update.mockResolvedValue({ affected: 1 });

    await expect(
      service.login({
        id: "user-1",
        email: "user@example.com",
        username: "user",
        isAdmin: true,
      }),
    ).resolves.toMatchObject({
      access_token: "access-token",
      refresh_token: "refresh-token",
      user: {
        id: "user-1",
        isAdmin: true,
      },
    });

    expect(usersRepo.update).toHaveBeenCalledWith(
      { id: "user-1" },
      expect.objectContaining({
        refreshTokenHash: expect.any(String),
        refreshTokenExpiresAt: expect.any(Date),
      }),
    );
  });
});
