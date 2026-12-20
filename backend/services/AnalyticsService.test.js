const test = require("node:test");
const assert = require("node:assert/strict");
const { DatabaseSync } = require("node:sqlite");
const AnalyticsService = require("./AnalyticsService");

// Run the aggregation SQL against isolated fixtures without connecting to the CRM.
function fixture(t, companyId = "a") {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.function("MONTH", date => Number(date.slice(5, 7)));
  db.exec(`
    CREATE TABLE Properties (id INTEGER PRIMARY KEY, company_id TEXT, status TEXT, rent_sale TEXT, available_from TEXT);
    CREATE TABLE property_contracts (id INTEGER PRIMARY KEY, company_id TEXT, property_id INTEGER,
      contract_start_date TEXT, contract_end_date TEXT);
    CREATE TABLE tenants (id INTEGER PRIMARY KEY, company_id TEXT, status TEXT);
    CREATE TABLE owners (id INTEGER PRIMARY KEY, company_id TEXT, status TEXT);
    CREATE TABLE brokers (id INTEGER PRIMARY KEY, company_id TEXT, status TEXT);
    INSERT INTO Properties VALUES
      (1,'a','active','rent',NULL), (2,'a','active','sale',NULL), (3,'a','inactive','rent',NULL),
      (4,'a','active','rent','2026-03-02'), (5,'a','active','rent','2026-03-01'),
      (6,'a','rented','rent',NULL), (7,'a','rented','rent',NULL), (8,'b','active','rent',NULL),
      (9,'a','rented','rent',NULL);
    INSERT INTO property_contracts VALUES
      (1,'a',1,'2025-12-31','2026-03-01'), (2,'a',6,'2026-03-01','2026-09-30'),
      (3,'a',7,'2026-01-01','2026-02-28'), (4,'a',9,'2026-03-02','2027-01-31'),
      (5,'b',5,'2026-01-01','2026-12-31'), (6,'a',3,'2026-01-20','2026-01-28');
    INSERT INTO tenants VALUES (1,'a','inactive'), (2,'a','active'), (3,'b','active');
    INSERT INTO owners VALUES (1,'a','active'), (2,'b','active');
    INSERT INTO brokers VALUES (1,'a','blocked'), (2,NULL,'active'), (3,'b','active');
  `);
  const adapter = { query: (sql, { replacements }) => db.prepare(sql).all(replacements) };
  return new AnalyticsService(adapter, companyId, "2026-03-01");
}

test("listing status, inclusive current occupancy and availability are separate company counts", async t => {
  assert.deepEqual(await fixture(t).properties(), {
    totalProperties: 8, activeProperties: 4, inactiveProperties: 1, rentedProperties: 2, availableProperties: 1
  });
});

test("counts each contract once when it starts, including expired contracts but not future starts", async t => {
  const service = fixture(t);
  const { year, monthlyPerformance } = await service.rentalPerformance();
  assert.equal(year, 2026);
  assert.deepEqual(monthlyPerformance.map(item => item.totalRented), [2, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  const previous = await service.rentalPerformance(2025);
  assert.equal(previous.year, 2025);
  assert.deepEqual(previous.monthlyPerformance.filter(item => item.totalRented), [{ month: "Dec", totalRented: 1 }]);
});

test("registered role totals match company directories, independent of contract counts", async t => {
  assert.deepEqual(await fixture(t).users(), { totalTenants: 2, totalOwners: 1, totalBrokers: 1 });
});

test("an empty company receives zero counts and twelve months", async t => {
  const service = fixture(t, "empty");
  assert.deepEqual(await service.properties(), {
    totalProperties: 0, activeProperties: 0, inactiveProperties: 0, rentedProperties: 0, availableProperties: 0
  });
  assert.deepEqual(await service.users(), { totalTenants: 0, totalOwners: 0, totalBrokers: 0 });
  const { monthlyPerformance } = await service.rentalPerformance();
  assert.equal(monthlyPerformance.length, 12);
  assert.ok(monthlyPerformance.every(item => item.totalRented === 0));
});
