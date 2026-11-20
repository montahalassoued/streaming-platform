import { AppService } from "./app.service";

describe("AppService", () => {
  it("returns the backend status message", () => {
    expect(new AppService().getHello()).toBe("Streaming backend is running");
  });
});
