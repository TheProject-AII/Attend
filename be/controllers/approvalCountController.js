const pool = require("../config/db");

const ROLE = {
  HR: 2,
  FINANCE: 6,
  DIRECTOR: 7,
};

async function count(sql, params = []) {
  const result = await pool.query(sql, params);
  return Number(result.rows[0]?.count || 0);
}

// GET /api/approvals/pending-counts
// Jumlah pengajuan yang masih menunggu persetujuan user yang login
exports.getPendingCounts = async (req, res) => {
  try {
    const userResult = await pool.query(
      "SELECT role_id FROM users WHERE id = $1",
      [req.user.id],
    );

    const roleId = Number(userResult.rows[0]?.role_id);
    const data = {};

    if (roleId === ROLE.HR) {
      const [leave, attendanceCorrection, paySlip, businessTrip] =
        await Promise.all([
          count(
            "SELECT count(*) FROM leave_requests WHERE status LIKE 'PENDING%'",
          ),
          count(
            "SELECT count(*) FROM attendance_edit_requests WHERE status LIKE 'PENDING%'",
          ),
          count(
            "SELECT count(*) FROM pay_slip_requests WHERE status = 'PENDING'",
          ),
          // Termasuk yang masih menunggu atasan, supaya HR bisa mengingatkan
          count(
            "SELECT count(*) FROM business_trips WHERE status IN ('PENDING_HR', 'PENDING_MANAGER')",
          ),
        ]);

      Object.assign(data, {
        leave,
        attendanceCorrection,
        paySlip,
        businessTrip,
      });
    }

    if (roleId === ROLE.FINANCE) {
      const [tripDisbursement, tripSettlement, payroll] = await Promise.all([
        count(
          "SELECT count(*) FROM business_trips WHERE status = 'PENDING_FINANCE'",
        ),
        count(
          "SELECT count(*) FROM business_trip_settlements WHERE status = 'SUBMITTED'",
        ),
        count(
          "SELECT count(*) FROM payroll_periods WHERE status = 'PENDING_FINANCE'",
        ),
      ]);

      Object.assign(data, {
        businessTripFinance: tripDisbursement + tripSettlement,
        payroll,
      });
    }

    if (roleId === ROLE.DIRECTOR) {
      const [businessTripDirector, payroll] = await Promise.all([
        count(
          "SELECT count(*) FROM business_trips WHERE status = 'PENDING_DIRECTOR'",
        ),
        count(
          "SELECT count(*) FROM payroll_periods WHERE status = 'PENDING_DIRECTOR'",
        ),
      ]);

      Object.assign(data, { businessTripDirector, payroll });
    }

    return res.json({ success: true, data });
  } catch (error) {
    console.error("GET PENDING COUNTS ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Gagal mengambil jumlah pengajuan yang menunggu.",
    });
  }
};
