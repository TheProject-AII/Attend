require("dotenv").config();

const express = require("express");
const cors = require("cors");
const path = require("path");

const app = express();

// ==============================
// Database
// ==============================
const pool = require("./config/db");

// ==============================
// CORS
// ==============================

const allowedOrigins = [
  "https://localhost",
  "https://hris.so-mak.com",
  "http://localhost:5173",
  process.env.FRONTEND_URL,
];

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "Accept"],
  }),
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ==============================
// Routes
// ==============================
const authRoutes = require("./routes/authRoutes");
const attendanceRoutes = require("./routes/attendance.routes");
const officeRoutes = require("./routes/office");
const dashboardRoutes = require("./routes/dashboardRoutes");
const leaveRoutes = require("./routes/leaveRoutes");
const supervisorRoutes = require("./routes/leaderRoutes");
const notificationRoutes = require("./routes/notificationRoute");
const testRoutes = require("./routes/testRoutes");
const overtimeRoutes = require("./routes/overtimeRoutes");
const announcementRoutes = require("./routes/announRoute");
const settingsRoutes = require("./routes/settingsRoutes");
const startAutoCheckoutJob = require("./jobs/attendanceAutoCheckout");
const payrollRoutes = require("./routes/payrollRoutes");
const terRoutes = require("./routes/terRoutes");
const businessTripRoutes = require("./routes/businessTripRoutes");
const appVersionRoutes = require("./routes/appVersionRoutes");

startAutoCheckoutJob();
app.use("/api/app-version", appVersionRoutes);
app.use("/api/approvals", require("./routes/approvalRoutes"));
app.use("/api/directory", require("./routes/directoryRoutes"));
app.use("/api/settings", settingsRoutes);
app.use("/api/overtime", overtimeRoutes);
app.use("/api/payroll", payrollRoutes);
app.use("/api/master-ter", terRoutes);
// ==============================
// Middleware
// ==============================
app.use("/api/announcements", announcementRoutes);
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// ==============================
// API Routes
// ==============================
app.use("/api/auth", authRoutes);
app.use("/api/attendance", attendanceRoutes);
app.use("/api/office", officeRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/leave", leaveRoutes);
app.use("/api/leader", supervisorRoutes);
app.use("/api/notification", notificationRoutes);
app.use("/api/late-compensation", require("./routes/lateCompensation.routes"));
app.use("/api/business-trips", businessTripRoutes);
// ==============================
// Root
// ==============================
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "REST API Running 🚀",
  });
});

// check railway

app.get("/health", (req, res) => {
  res.status(200).json({
    success: true,
    status: "OK",
    service: "So-Mak REST API",
  });
});

// ==============================
// PostgreSQL Test
// ==============================
(async () => {
  try {
    const result = await pool.query("SELECT NOW()");
  } catch (err) {
    console.error("❌ PostgreSQL Error");
    console.error(err);
  }
})();

// ==============================
// Server
// ==============================
const PORT = process.env.PORT || 3000;

// Jalankan HTTP server hanya saat development lokal
if (require.main === module) {
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`🚀 Server running on port ${PORT}`);
  });
}

// Digunakan oleh Vercel Functions
module.exports = app;
