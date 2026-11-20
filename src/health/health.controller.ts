import { Controller, Get, HttpCode, HttpStatus } from "@nestjs/common";
import { HealthService } from "./health.service";

@Controller("health")
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  liveness() {
    return {
      status: "ok",
    };
  }

  @Get("ready")
  @HttpCode(HttpStatus.OK)
  readiness() {
    return this.healthService.readiness();
  }
}
