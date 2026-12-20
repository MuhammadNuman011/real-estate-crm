const { Op, col, fn, literal, where } = require("sequelize");
const PropertyContracts = require("../modals/PropertyContract");

const contractNumber = fn("CONCAT", "CTR-", col("PropertyContracts.id"));
// Use one expression for filtering and display. Both contract dates are DATEONLY.
const contractStatus = literal(`CASE
  WHEN \`PropertyContracts\`.\`contract_start_date\` > UTC_DATE() THEN 'upcoming'
  WHEN \`PropertyContracts\`.\`contract_end_date\` < UTC_DATE() THEN 'expired'
  ELSE 'active' END`);

function positiveInteger(value, maximum = 2147483647) {
  return typeof value === "string" && /^[1-9]\d*$/.test(value) && Number(value) <= maximum;
}

function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function listFilters(query) {
  const { page = "1", limit = "10", search = "", status = "", start_date = "", end_date = "" } = query;
  if (!positiveInteger(page) || !positiveInteger(limit, 100)) {
    return { error: "Page and limit must be positive integers. The maximum limit is 100." };
  }
  if (![search, status, start_date, end_date].every(value => typeof value === "string")) {
    return { error: "Supply each contract filter only once." };
  }
  if (search.length > 255) return { error: "Search must be 255 characters or fewer." };
  const selectedStatus = status.trim().toLowerCase();
  if (!["", "all", "active", "expired", "upcoming"].includes(selectedStatus)) {
    return { error: "Invalid contract status." };
  }
  if ((start_date && !validDate(start_date)) || (end_date && !validDate(end_date))) {
    return { error: "Use a valid date in YYYY-MM-DD format." };
  }
  if (start_date && end_date && start_date > end_date) {
    return { error: "End date must be on or after the start date." };
  }

  const filters = {};
  if (start_date) filters.contract_start_date = { [Op.gte]: start_date };
  if (end_date) filters.contract_end_date = { [Op.lte]: end_date };
  if (selectedStatus && selectedStatus !== "all") {
    filters[Op.and] = [where(contractStatus, selectedStatus)];
  }
  if (search.trim()) {
    const pattern = "%" + search.trim().replace(/[\\%_]/g, "\\$&") + "%";
    filters[Op.or] = [
      { "$tenant.name$": { [Op.like]: pattern } },
      { "$owner.name$": { [Op.like]: pattern } },
      where(contractNumber, Op.like, pattern)
    ];
  }
  return { page: Number(page), limit: Number(limit), filters };
}

async function listContracts(companyId, { page, limit, filters }) {
  const contact = ["id", "name", "email", "mobile"];
  function include(association, attributes) {
    return { association, attributes, required: false, where: { company_id: companyId } };
  }

  const { rows, count } = await PropertyContracts.findAndCountAll({
    attributes: {
      exclude: ["company_id"],
      include: [[contractNumber, "contract_number"], [contractStatus, "status"]]
    },
    where: { ...filters, company_id: companyId },
    include: [
      include("tenant", contact.concat("nationality", "status")),
      include("owner", contact.concat("status")),
      include("broker", contact),
      include("property", ["id", "title", "property_type", "bedrooms", "bathrooms", "area", "area_unit", "status"])
    ],
    order: [["createdAt", "DESC"], ["id", "DESC"]],
    limit,
    offset: (page - 1) * limit
  });
  return { contracts: rows, pagination: { page, limit, total: count, totalPages: Math.ceil(count / limit) } };
}

async function removeContract(companyId, selector, transaction) {
  const contract = await PropertyContracts.findOne({
    where: { ...selector, company_id: companyId },
    transaction,
    lock: transaction.LOCK.UPDATE
  });
  if (!contract) return null;
  await contract.destroy({ transaction });
  return contract;
}

module.exports = { positiveInteger, listFilters, listContracts, removeContract };
