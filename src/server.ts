import app from "./app";
import { env } from "./config/env";
import { prisma } from "./lib/prisma";

async function start() {
  try {
    app.listen(env.PORT, () => {
      console.log(`PitchPass API running on http://localhost:${env.PORT} (${env.NODE_ENV})`);
    });
  } catch (err) {
    console.error("Failed to start server:", err);
    await prisma.$disconnect();
    process.exit(1);
  }
}

process.on("SIGINT", async () => {
  await prisma.$disconnect();
  process.exit(0);
});

process.on("SIGTERM", async () => {
  await prisma.$disconnect();
  process.exit(0);
});

void start();
