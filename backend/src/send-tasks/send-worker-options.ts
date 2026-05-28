export interface SendWorkerOptions {
  intervalMs: number;
}

export function getSendWorkerOptions(env: NodeJS.ProcessEnv = process.env): SendWorkerOptions {
  return {
    intervalMs: parsePositiveInteger(env.SEND_WORKER_INTERVAL_MS, 5000),
  };
}

function parsePositiveInteger(value: string | undefined, fallback: number) {
  if (!value) {
    return fallback;
  }

  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}
