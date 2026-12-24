import { MongoMemoryServer } from "mongodb-memory-server";
import { env } from "../config/env";
import { connectDb } from "../db";
import { createApp } from "../app";
import { User, City, Industry, JobType } from "../models";
import { hashPassword } from "../utils/password";

/** Local try-out without MongoDB: in-memory DB + demo admin (admin@uniwasdann.local / Admin12345!). Data is lost on exit. */
(async () => {
  const mem = await MongoMemoryServer.create();
  await connectDb(mem.getUri("uniwasdann"));
  await User.create({ name: "Demo Admin", email: "admin@uniwasdann.local", password: await hashPassword("Admin12345!"), role: "superadmin" });
  await City.insertMany([["Leipzig", "04109"], ["Halle (Saale)", "06108"], ["Dresden", "01067"]].map(([name, zip]) => ({ name, zip })));
  await Industry.insertMany(["Logistik", "IT & Software", "Energie"].map(name => ({ name })));
  await JobType.insertMany(["Ausbildung", "Duales Studium", "Praktikum", "Vollzeit"].map(name => ({ name })));
  // Express 5 passes listen errors (e.g. port already in use) to this callback
  createApp().listen(env.port, err => {
    if (err) {
      console.error(`\n[api] could not listen on port ${env.port}: ${err.message}\n  Is another server (e.g. npm run dev / dev:memory) already running?\n`);
      process.exit(1);
    }
    console.log(`[api] in-memory http://localhost:${env.port}  login: admin@uniwasdann.local / Admin12345!`);
  });
})().catch(e => { console.error(e); process.exit(1); });
