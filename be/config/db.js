require("dotenv").config();

const { Pool } = require("pg");
const fs = require("fs");
const path = require("path");

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL belum diatur di file .env");
}

const caPath = process.env.PG_CA_CERT
  ? path.resolve(process.env.PG_CA_CERT)
  : "/app/certs/postgres-ca.pem";

if (!fs.existsSync(caPath)) {
  throw new Error(`PostgreSQL CA certificate tidak ditemukan: ${caPath}`);
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: {
    ca: fs.readFileSync(caPath, "utf8"),
    rejectUnauthorized: true,
    servername: "srv1199673.hstgr.cloud",
  },
  options: "-c timezone=Asia/Jakarta",
});

pool.on("connect", () => {
  console.log("✅ PostgreSQL Connected");
  console.log("🌏 Timezone: Asia/Jakarta");
});

pool.on("error", (err) => {
  console.error("❌ PostgreSQL Pool Error:", err);
});

module.exports = pool;
