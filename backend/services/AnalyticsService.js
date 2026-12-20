const { QueryTypes } = require("sequelize");

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function counts(row) {
  return Object.fromEntries(Object.entries(row).map(([key, value]) => [key, Number(value ?? 0)]));
}

class AnalyticsService {
  constructor(db, companyId, today = new Date().toISOString().slice(0, 10)) {
    this.db = db;
    this.companyId = companyId;
    // Contract dates are DATEONLY. Use one UTC calendar day across the entire request.
    this.today = today;
  }

  select(sql, params = {}) {
    return this.db.query(sql, {
      type: QueryTypes.SELECT,
      replacements: { companyId: this.companyId, ...params }
    });
  }

  async properties() {
    // Listing status and occupancy are independent: even an active listing can have a contract.
    const [row] = await this.select(`
      SELECT COUNT(DISTINCT p.id) AS totalProperties,
             COUNT(DISTINCT CASE WHEN p.status = 'active' THEN p.id END) AS activeProperties,
             COUNT(DISTINCT CASE WHEN p.status = 'inactive' THEN p.id END) AS inactiveProperties,
             COUNT(DISTINCT CASE WHEN c.id IS NOT NULL THEN p.id END) AS rentedProperties,
             COUNT(DISTINCT CASE WHEN p.status = 'active' AND p.rent_sale = 'rent'
                                   AND (p.available_from IS NULL OR p.available_from <= :today)
                                   AND c.id IS NULL THEN p.id END) AS availableProperties
      FROM \`Properties\` p
      LEFT JOIN property_contracts c ON c.property_id = p.id AND c.company_id = p.company_id
        AND :today BETWEEN c.contract_start_date AND c.contract_end_date
      WHERE p.company_id = :companyId
    `, { today: this.today });
    return counts(row);
  }

  async rentalPerformance(year = Number(this.today.slice(0, 4))) {
    // A saved contract is one event, not one event per month of occupancy.
    const rows = await this.select(`
      SELECT MONTH(contract_start_date) AS monthNumber, COUNT(*) AS totalRented
      FROM property_contracts
      WHERE company_id = :companyId
        AND contract_start_date BETWEEN :start AND :end
        AND contract_start_date <= :today
      GROUP BY MONTH(contract_start_date)
    `, { start: `${year}-01-01`, end: `${year}-12-31`, today: this.today });

    const totals = new Map(rows.map(row => [Number(row.monthNumber), Number(row.totalRented)]));
    return {
      year,
      monthlyPerformance: months.map((month, index) => ({ month, totalRented: totals.get(index + 1) ?? 0 }))
    };
  }

  async users() {
    // Match the company directories (all registered statuses). IDs are local to each role.
    const [row] = await this.select(`
      SELECT (SELECT COUNT(*) FROM tenants WHERE company_id = :companyId) AS totalTenants,
             (SELECT COUNT(*) FROM owners WHERE company_id = :companyId) AS totalOwners,
             (SELECT COUNT(*) FROM brokers WHERE company_id = :companyId) AS totalBrokers
    `);
    return counts(row);
  }
}

module.exports = AnalyticsService;
