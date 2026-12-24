import mongoose from "mongoose";
import dns from "dns";
import { env } from "./config/env";

/** Hide user:password in a MongoDB URI before logging it. */
export const redactUri = (uri: string) => uri.replace(/\/\/[^@/]+@/, "//***@");

export async function connectDb(uri: string) {
  mongoose.set("strictQuery", true);
  if (env.dnsServers.length) dns.setServers(env.dnsServers);
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    throw new Error(
      `MongoDB is not reachable at ${redactUri(uri)} (${msg}).\n` +
        "  • Set MONGO_URI in uniwasdann_backend/.env (copy .env.example), e.g. a MongoDB Atlas URI, or\n" +
        (/querySrv/.test(msg) ? "  • the DNS cannot resolve the SRV record: set DNS_SERVERS=8.8.8.8,1.1.1.1 in .env, or\n" : "") +
        "  • start a local MongoDB, or\n" +
        "  • run `npm run dev:memory` to try the API without MongoDB (data is lost on exit)."
    );
  }
  console.log(`[db] connected to ${redactUri(uri)}`);
}
