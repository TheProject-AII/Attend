require("dotenv").config();

const { Pool } = require("pg");
const fs = require("fs");

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL belum diatur di file .env");
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: {
    ca: fs.readFileSync("/app/certs/postgres-ca.pem", "utf8"),
    rejectUnauthorized: true,
    servername: "srv1199673.hstgr.cloud",
  },
  options: "-c timezone=Asia/Jakarta",
});

pool.on("connect", () => {
  console.log("✅ PostgreSQL VPS Connected");
  console.log("🌏 Timezone: Asia/Jakarta");
});

pool.on("error", (err) => {
  console.error("❌ PostgreSQL Pool Error:", err);
});

module.exports = pool;
