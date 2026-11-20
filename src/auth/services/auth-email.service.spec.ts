import { AuthEmailService } from "./auth-email.service";

describe("AuthEmailService", () => {
  const originalBase = process.env.FRONTEND_URL;
  afterAll(() => {
    if (originalBase === undefined) delete process.env.FRONTEND_URL;
    else process.env.FRONTEND_URL = originalBase;
  });

  it("builds verification and reset links against the frontend URL", async () => {
    process.env.FRONTEND_URL = "https://app.example/";
    const service = new AuthEmailService();
    const spy = jest.spyOn(console, "info").mockImplementation(() => {});
    await service.sendVerificationEmail("a@example.com", "token with spaces");
    await service.sendPasswordResetEmail("a@example.com", "reset-token");
    expect(spy).toHaveBeenCalledWith(
      expect.stringContaining(
        "https://app.example/verify-email?token=token%20with%20spaces",
      ),
    );
    expect(spy).toHaveBeenCalledWith(
      expect.stringContaining(
        "https://app.example/reset-password?token=reset-token",
      ),
    );
    spy.mockRestore();
  });
});
