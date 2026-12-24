import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import { env } from "./config/env";
import { uploadRoot } from "./middleware/upload";
import { errorHandler, notFoundHandler } from "./middleware/error";
import { JobType, Industry, City } from "./models";
import auth from "./routes/auth";
import accounts from "./routes/accounts";
import admins from "./routes/admins";
import companies from "./routes/companies";
import jobs from "./routes/jobs";
import settings from "./routes/settings";
import dashboard from "./routes/dashboard";
import uploads from "./routes/uploads";
import publicApi from "./routes/public";
import contactQueries from "./routes/contactQueries";
import pricing from "./routes/pricing";
import { masterDataRouter } from "./routes/masterData";

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
  app.use("/api/public", cors()); // the app may call from anywhere
  app.use(cors({ origin: env.corsOrigins, credentials: false }));
  app.use(express.json({ limit: "1mb" }));
  if (process.env.NODE_ENV !== "test") app.use(morgan("dev"));

  app.use("/uploads", express.static(uploadRoot, { maxAge: "7d", index: false }));

  app.get("/api/health", (_req, res) => { res.json({ ok: true }); });
  app.use("/api/auth", auth);
  app.use("/api/accounts", accounts);
  app.use("/api/admins", admins);
  app.use("/api/companies", companies);
  app.use("/api/jobs", jobs);
  app.use("/api/job-types", masterDataRouter(JobType, "Job type", { model: "job", field: "jobTypes" }));
  app.use("/api/industries", masterDataRouter(Industry, "Industry", { model: "company", field: "industry" }));
  app.use("/api/cities", masterDataRouter(City, "City", { model: "company", field: "cities" }, { withZip: true }));
  app.use("/api/settings", settings);
  app.use("/api/dashboard", dashboard);
  app.use("/api/uploads", uploads);
  app.use("/api/contact-queries", contactQueries);
  app.use("/api/pricing", pricing);
  app.use("/api/public", publicApi);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
