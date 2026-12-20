const db = require("../config/db");
const Sequelize = require("sequelize");

const PropertyContracts = db.define(
  "PropertyContracts",
  {
    id: {
      type: Sequelize.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },

    property_id: {
      type: Sequelize.INTEGER,
      allowNull: false,
      unique: true,
    },

    broker_id: {
      type: Sequelize.INTEGER,
      allowNull: false,
    },

    owner_id: {
      type: Sequelize.INTEGER,
      allowNull: false,
    },

    tenant_id: {
      type: Sequelize.INTEGER,
      allowNull: false,
    },

    contract_start_date: {
      type: Sequelize.DATEONLY,
      allowNull: false,
    },

    contract_end_date: {
      type: Sequelize.DATEONLY,
      allowNull: false,
    },

    amount: {
      type: Sequelize.DECIMAL(15, 2),
      allowNull: false,
    },

    company_id: {
      type: Sequelize.STRING,
      allowNull: false,
    },
  },
  {
    tableName: "property_contracts",
    timestamps: true,
    underscored: true,
  }
);

// Map the existing keys without changing constraints on legacy databases.
PropertyContracts.belongsTo(require("./Tenant"), { as: "tenant", foreignKey: "tenant_id", constraints: false });
PropertyContracts.belongsTo(require("./Owner"), { as: "owner", foreignKey: "owner_id", constraints: false });
PropertyContracts.belongsTo(require("./Broker"), { as: "broker", foreignKey: "broker_id", constraints: false });
PropertyContracts.belongsTo(require("./Properties"), { as: "property", foreignKey: "property_id", constraints: false });

module.exports = PropertyContracts;
