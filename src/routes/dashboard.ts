import { Router } from "express";
import { Company, Job, User, City, Industry, JobType } from "../models";
import { requireAuth, requireSuperAdmin } from "../middleware/auth";

const r = Router();
r.use(requireAuth, requireSuperAdmin);

r.get("/", async (_req, res) => {
  const [companies, activeCompanies, jobs, activeJobs, accounts, admins, cities, industries, jobTypes, recentCompanies, recentJobs] = await Promise.all([
    Company.countDocuments(),
    Company.countDocuments({ status: "active" }),
    Job.countDocuments(),
    Job.countDocuments({ status: "active" }),
    User.countDocuments({ role: "company" }),
    User.countDocuments({ role: "superadmin" }),
    City.countDocuments(),
    Industry.countDocuments(),
    JobType.countDocuments(),
    Company.find().sort({ createdAt: -1 }).limit(5).select("name status logo createdAt").lean(),
    Job.find().sort({ createdAt: -1 }).limit(5).select("title status company createdAt").populate("company", "name").lean(),
  ]);
  res.json({
    counts: { companies, activeCompanies, jobs, activeJobs, accounts, admins, cities, industries, jobTypes },
    recentCompanies,
    recentJobs,
  });
});

export default r;
