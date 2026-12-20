const db = require("../config/db");
const requireCompanyAuth = require("../middleware/requireCompanyAuth");
const AnalyticsService = require("../services/AnalyticsService");

async function dashboard(service, year) {
  const sections = ["properties", "rentalPerformance", "users"];
  const results = await Promise.allSettled(sections.map(section => service[section](year)));
  const data = {};
  for (const [index, result] of results.entries()) {
    const section = sections[index];
    if (result.status === "rejected") {
      console.error(`Analytics ${section} failed:`, result.reason);
      // A missing section can be retried individually; it is not a zero count.
      data[section] = null;
    } else {
      data[section] = result.value;
    }
  }
  return results.every(result => result.status === "rejected") ? null : data;
}

function analytics(section) {
  return async function(req, res) {
    const year = section === "rentalPerformance" || section === "dashboard" ? req.query.year : undefined;
    if (year !== undefined && (typeof year !== "string" || !/^[1-9]\d{3}$/.test(year))) {
      return res.status(400).json({ success: false, error: "Supply a single four-digit year." });
    }

    try {
      const service = new AnalyticsService(db, String(req.company.id));
      const selectedYear = year === undefined ? undefined : Number(year);
      const data = section === "dashboard" ? await dashboard(service, selectedYear) : await service[section](selectedYear);
      if (data) return res.json({ success: true, data });
    } catch (error) {
      console.error(`Analytics ${section} failed:`, error);
    }
    return res.status(500).json({ success: false, error: "Unable to retrieve analytics." });
  };
}

module.exports = function(app) {
  app.get("/api/analytics/properties", requireCompanyAuth, analytics("properties"));
  app.get("/api/analytics/rental-performance", requireCompanyAuth, analytics("rentalPerformance"));
  app.get("/api/analytics/users", requireCompanyAuth, analytics("users"));
  app.get("/api/analytics/dashboard", requireCompanyAuth, analytics("dashboard"));
};
