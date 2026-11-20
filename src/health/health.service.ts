import { Injectable, ServiceUnavailableException } from "@nestjs/common";
import { DataSource } from "typeorm";
import { RedisService } from "../redis/redis.service";

@Injectable()
export class HealthService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly redisService: RedisService,
  ) {}

  async readiness() {
    const checks = {
      database: await this.checkDatabase(),
      redis: await this.checkRedis(),
    };
    const ready = Object.values(checks).every((check) => check.status === "ok");

    if (!ready) {
      throw new ServiceUnavailableException({
        status: "not_ready",
        checks,
      });
    }

    return {
      status: "ok",
      checks,
    };
  }

  private async checkDatabase() {
    if (!this.dataSource.isInitialized) {
      return { status: "error", reason: "database is not initialized" };
    }

    try {
      await this.dataSource.query("SELECT 1");
      return { status: "ok" };
    } catch {
      return { status: "error", reason: "database query failed" };
    }
  }

  private async checkRedis() {
    if (!this.redisService.isEnabled) {
      return { status: "error", reason: "redis is not configured" };
    }

    try {
      await this.redisService.ping();
      return { status: "ok" };
    } catch {
      return { status: "error", reason: "redis ping failed" };
    }
  }
}
