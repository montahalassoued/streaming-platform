import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { DataSource } from "typeorm";
import { RedisService } from "../src/redis/redis.service";
import { HealthController } from "../src/health/health.controller";
import { HealthService } from "../src/health/health.service";

describe("health endpoints", () => {
  let app: INestApplication;

  beforeAll(async () => {
    const dataSource = {
      isInitialized: true,
      query: jest.fn().mockResolvedValue([{ "?column?": 1 }]),
    };
    const redisService = {
      isEnabled: true,
      ping: jest.fn().mockResolvedValue("PONG"),
    };
    const moduleRef = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        HealthService,
        { provide: DataSource, useValue: dataSource },
        { provide: RedisService, useValue: redisService },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it("returns liveness without checking dependencies", async () => {
    await request(app.getHttpServer())
      .get("/health")
      .expect(200)
      .expect({ status: "ok" });
  });

  it("returns readiness when dependencies respond", async () => {
    await request(app.getHttpServer())
      .get("/health/ready")
      .expect(200)
      .expect({
        status: "ok",
        checks: {
          database: { status: "ok" },
          redis: { status: "ok" },
        },
      });
  });
});
