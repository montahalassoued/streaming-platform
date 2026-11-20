import {
  getDatabaseUrl,
  getFrontendUrl,
  getPort,
  getRequiredEnv,
} from "./environment.config";

describe("environment configuration", () => {
  const originalEnvironment = process.env;

  beforeEach(() => {
    process.env = { ...originalEnvironment };
  });

  afterAll(() => {
    process.env = originalEnvironment;
  });

  it("requires non-empty environment values", () => {
    delete process.env.REQUIRED_VALUE;

    expect(() => getRequiredEnv("REQUIRED_VALUE")).toThrow(
      "REQUIRED_VALUE must be configured",
    );
  });

  it("parses a valid port and rejects invalid ports", () => {
    process.env.PORT = "4000";
    expect(getPort()).toBe(4000);

    process.env.PORT = "70000";
    expect(() => getPort()).toThrow(
      "PORT must be an integer between 1 and 65535",
    );
  });

  it("requires the database URL", () => {
    process.env.DATABASE_URL = "postgres://localhost/streaming";
    expect(getDatabaseUrl()).toBe("postgres://localhost/streaming");

    delete process.env.DATABASE_URL;
    expect(() => getDatabaseUrl()).toThrow("DATABASE_URL must be configured");
  });

  it("uses the local frontend URL when none is configured", () => {
    delete process.env.FRONTEND_URL;
    expect(getFrontendUrl()).toBe("http://localhost:8083");
  });
});
