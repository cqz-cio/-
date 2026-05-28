import { getSendWorkerOptions } from "./send-worker-options";

describe("getSendWorkerOptions", () => {
  it("uses safe defaults when environment values are missing or invalid", () => {
    expect(getSendWorkerOptions({})).toEqual({ intervalMs: 5000 });
    expect(getSendWorkerOptions({ SEND_WORKER_INTERVAL_MS: "0" })).toEqual({ intervalMs: 5000 });
    expect(getSendWorkerOptions({ SEND_WORKER_INTERVAL_MS: "abc" })).toEqual({ intervalMs: 5000 });
  });

  it("accepts a positive integer polling interval", () => {
    expect(getSendWorkerOptions({ SEND_WORKER_INTERVAL_MS: "1000" })).toEqual({ intervalMs: 1000 });
  });
});
