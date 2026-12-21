import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { prisma } from "./config/prisma.js";
import { startReminderJob } from "./modules/appointments/services/reminder.service.js";
const waitForDatabase = async () => {
  const maxAttempts = 10;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      await prisma.$queryRaw`SELECT 1`;
      console.log("MySQL is ready.");
      return;
    } catch (error) {
      if (attempt === maxAttempts) throw error;
      console.log(`Waiting for MySQL (${attempt}/${maxAttempts})...`);
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
  }
};

const start = async () => {
  await waitForDatabase();

  const reminderJob = startReminderJob();
  const server = createApp().listen(env.PORT, () =>
    console.log(`API ready at http://localhost:${env.PORT}${env.API_PREFIX}`),
  );
  const shutdown = (signal: string) => {
    console.log(`Received ${signal}; shutting down...`);
    reminderJob.stop();
    server.close(() => {
      void prisma.$disconnect().finally(() => process.exit(0));
    });
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
};

void start().catch(async (error: unknown) => {
  console.error("API could not connect to MySQL and did not start:", error);
  await prisma.$disconnect();
  process.exitCode = 1;
});
