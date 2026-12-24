import dotenv from "dotenv";
dotenv.config({ quiet: true });

const num = (v: string | undefined, d: number) => (v && !Number.isNaN(Number(v)) ? Number(v) : d);

export const env = {
  port: num(process.env.PORT, 4000),
  mongoUri: process.env.MONGO_URI || "mongodb://127.0.0.1:27017/uniwasdann",
  jwtSecret: process.env.JWT_SECRET || "",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
  apiUrl: (process.env.API_URL || "http://localhost:4000").replace(/\/$/, ""),
  adminUrl: (process.env.ADMIN_URL || "http://localhost:3000").replace(/\/$/, ""),
  corsOrigins: (process.env.CORS_ORIGINS || "http://localhost:3000").split(",").map(s => s.trim()).filter(Boolean),
  smtp: {
    host: process.env.SMTP_HOST || "",
    port: num(process.env.SMTP_PORT, 587),
    secure: process.env.SMTP_SECURE === "true",
    user: process.env.SMTP_USER || "",
    pass: process.env.SMTP_PASS || "",
    from: process.env.SMTP_FROM || "Uni was dann? <no-reply@example.com>",
  },
  uploadDir: process.env.UPLOAD_DIR || "uploads",
  // optional, e.g. "8.8.8.8,1.1.1.1" – when the system DNS cannot resolve mongodb+srv:// SRV records
  dnsServers: (process.env.DNS_SERVERS || "").split(",").map(s => s.trim()).filter(Boolean),
};

if (!env.jwtSecret) {
  if (process.env.NODE_ENV === "production") throw new Error("JWT_SECRET is required");
  env.jwtSecret = "dev-only-secret-change-me";
  console.warn("[env] JWT_SECRET missing – using a dev-only secret");
}
