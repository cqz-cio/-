import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";
import { SendTaskProcessorService } from "./send-tasks/send-task-processor.service";
import { getSendWorkerOptions } from "./send-tasks/send-worker-options";

async function bootstrapWorker() {
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ["error", "warn", "log"],
  });
  const processor = app.get(SendTaskProcessorService);
  const options = getSendWorkerOptions();
  let stopping = false;
  let timer: NodeJS.Timeout | null = null;

  const runOnce = async () => {
    if (stopping) {
      return;
    }

    try {
      await processor.processDueItems(new Date());
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error(`[send-worker] process failed: ${message}`);
    } finally {
      if (!stopping) {
        timer = setTimeout(runOnce, options.intervalMs);
      }
    }
  };

  const shutdown = async () => {
    if (stopping) {
      return;
    }
    stopping = true;
    if (timer) {
      clearTimeout(timer);
    }
    await app.close();
  };

  process.once("SIGINT", () => {
    void shutdown();
  });
  process.once("SIGTERM", () => {
    void shutdown();
  });

  console.log(`[send-worker] started, interval=${options.intervalMs}ms`);
  await runOnce();
}

void bootstrapWorker();
