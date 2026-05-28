import { HealthController } from "./health.controller";

describe("HealthController", () => {
  it("returns service status", () => {
    const controller = new HealthController();

    expect(controller.check()).toEqual({
      status: "ok",
      service: "email-saas-api",
    });
  });
});
