const db = require("../config/db");
const requireCompanyAuth = require("../middleware/requireCompanyAuth");
const Properties = require("../modals/Properties");
const { positiveInteger, listFilters, listContracts, removeContract } = require("../services/propertyContracts");

module.exports = function(app) {
  app.get("/api/contracts", requireCompanyAuth, async function(req, res) {
    try {
      const options = listFilters(req.query);
      if (options.error) return res.status(400).json({ error: options.error });

      const result = await listContracts(String(req.company.id), options);
      return res.status(200).json(result);
    } catch (error) {
      console.error("Get contracts failed:", error);
      return res.status(500).json({ error: "Unable to retrieve contracts." });
    }
  });

  app.delete("/api/contracts/:id", requireCompanyAuth, async function(req, res) {
    if (!positiveInteger(req.params.id)) {
      return res.status(400).json({ error: "Invalid contract ID." });
    }
    try {
      const companyId = String(req.company.id);
      const deleted = await db.transaction(async function(transaction) {
        const contract = await removeContract(companyId, { id: Number(req.params.id) }, transaction);
        if (!contract) return false;

        // A rented listing requires a contract. Do not automatically publish it for rent.
        await Properties.update({ status: "inactive" }, {
          where: { id: contract.property_id, company_id: companyId, status: "rented" },
          transaction
        });
        return true;
      });
      if (!deleted) return res.status(404).json({ error: "Contract not found." });
      return res.sendStatus(204);
    } catch (error) {
      console.error("Delete contract failed:", error);
      return res.status(500).json({ error: "Unable to delete contract." });
    }
  });
};
