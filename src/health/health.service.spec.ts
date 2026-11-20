import { DataSource } from "typeorm";
import { RedisService } from "../redis/redis.service";
import { HealthService } from "./health.service";

describe("HealthService", () => {
  it("reports all dependencies as ready", async () => {
    const dataSource = {
      isInitialized: true,
      query: jest.fn().mockResolvedValue([{ "?column?": 1 }]),
    } as unknown as DataSource;
    const redisService = {
      isEnabled: true,
      ping: jest.fn().mockResolvedValue("PONG"),
    } as unknown as RedisService;
    const service = new HealthService(dataSource, redisService);

    await expect(service.readiness()).resolves.toEqual({
      status: "ok",
      checks: {
        database: { status: "ok" },
        redis: { status: "ok" },
      },
    });
  });

  it("reports a database failure as unavailable", async () => {
    const dataSource = {
      isInitialized: true,
      query: jest.fn().mockRejectedValue(new Error("database unavailable")),
    } as unknown as DataSource;
    const redisService = {
      isEnabled: true,
      ping: jest.fn().mockResolvedValue("PONG"),
    } as unknown as RedisService;
    const service = new HealthService(dataSource, redisService);

    await expect(service.readiness()).rejects.toMatchObject({
      status: 503,
      response: {
        status: "not_ready",
        checks: {
          database: { status: "error", reason: "database query failed" },
          redis: { status: "ok" },
        },
      },
    });
  });
});
