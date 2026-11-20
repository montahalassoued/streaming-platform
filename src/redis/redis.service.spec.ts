import { RedisService } from "./redis.service";

describe("RedisService", () => {
  it("returns disabled counters and publishing when Redis is not configured", async () => {
    const service = new RedisService();
    await expect(service.incrementViewerCount("s-1")).resolves.toBe(0);
    await expect(service.decrementViewerCount("s-1")).resolves.toBe(0);
    await expect(service.getViewerCount("s-1")).resolves.toBe(0);
    await expect(
      service.publish("channel", { ok: true }),
    ).resolves.toBeUndefined();
    expect(service.isEnabled).toBe(false);
  });

  it("uses a configured client for viewer counters", async () => {
    const service = new RedisService();
    const client = {
      incr: jest.fn().mockResolvedValue(3),
      decr: jest.fn().mockResolvedValue(0),
      del: jest.fn().mockResolvedValue(1),
      get: jest.fn().mockResolvedValue("4"),
    };
    (service as any).client = client;

    await expect(service.incrementViewerCount("s-1")).resolves.toBe(3);
    await expect(service.decrementViewerCount("s-1")).resolves.toBe(0);
    await expect(service.getViewerCount("s-1")).resolves.toBe(4);
    expect(client.del).toHaveBeenCalledWith("stream:viewers:s-1");
  });

  it("does not return a live ping before configuration", async () => {
    const service = new RedisService();
    await expect(service.ping()).rejects.toThrow("Redis is not configured");
  });
});
