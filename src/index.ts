import { env } from "./config/env";
import { connectDb } from "./db";
import { createApp } from "./app";

(async () => {
  await connectDb(env.mongoUri);
  // Express 5 passes listen errors (e.g. port already in use) to this callback
  createApp().listen(env.port, err => {
    if (err) {
      console.error(`\n[api] could not listen on port ${env.port}: ${err.message}\n  Is another server (e.g. npm run dev / dev:memory) already running?\n`);
      process.exit(1);
    }
    console.log(`[api] http://localhost:${env.port}`);
  });
})().catch(e => {
  console.error(`\n[api] could not start: ${e instanceof Error ? e.message : e}\n`);
  process.exit(1);
});
