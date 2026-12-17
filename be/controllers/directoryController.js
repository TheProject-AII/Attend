const pool = require("../config/db");
const { getPrivateFileUrl } = require("../services/storageService");

// GET /api/directory?search=
// Daftar karyawan aktif seluruh grup beserta status hari ini.
// Hanya nama, jabatan, dan departemen yang dikirim.
exports.getDirectory = async (req, res) => {
  try {
    const search = String(req.query.search || "").trim();
    const params = [];
    let searchFilter = "";

    if (search) {
      params.push(`%${search}%`);
      searchFilter = `
        AND (
          u.name ILIKE $1
          OR u.position ILIKE $1
          OR u.department ILIKE $1
        )`;
    }

    const result = await pool.query(
      `
      SELECT
        u.id,
        u.name,
        u.position,
        u.department,
        u.photo,
        CASE
          WHEN lv.id IS NOT NULL THEN 'ON_LEAVE'
          WHEN bt.id IS NOT NULL THEN 'ON_TRIP'
          WHEN att.id IS NOT NULL THEN 'PRESENT'
          ELSE NULL
        END AS today_status,
        CASE
          WHEN lv.id IS NOT NULL THEN lv.end_date
          WHEN bt.id IS NOT NULL THEN bt.return_date
          ELSE NULL
        END AS until_date
      FROM users u

      -- Cuti atau sakit yang sudah disetujui dan mencakup hari ini
      -- (izin per jam tidak dihitung)
      LEFT JOIN LATERAL (
        SELECT lr.id, lr.end_date
        FROM leave_requests lr
        WHERE lr.user_id = u.id
          AND lr.status = 'APPROVED'
          AND lr.leave_type NOT IN ('IZIN', 'IZIN_PULANG_AWAL')
          AND CURRENT_DATE BETWEEN lr.start_date AND lr.end_date
        ORDER BY lr.end_date DESC
        LIMIT 1
      ) lv ON TRUE

      -- Business Trip yang sedang berjalan hari ini
      LEFT JOIN LATERAL (
        SELECT b.id, b.return_date
        FROM business_trips b
        WHERE b.employee_id = u.id
          AND b.status IN ('PENDING_FINANCE', 'APPROVED', 'ON_TRIP')
          AND CURRENT_DATE BETWEEN b.departure_date AND b.return_date
        ORDER BY b.return_date DESC
        LIMIT 1
      ) bt ON TRUE

      -- Sudah check-in hari ini
      LEFT JOIN LATERAL (
        SELECT a.id
        FROM attendance a
        WHERE a.user_id = u.id
          AND a.attendance_date = CURRENT_DATE
          AND a.check_in IS NOT NULL
        LIMIT 1
      ) att ON TRUE

      WHERE u.status = TRUE
      ${searchFilter}
      ORDER BY u.name ASC
      `,
      params,
    );

    // Path foto di bucket diubah jadi link sementara, path aslinya tidak dikirim
    const data = await Promise.all(
      result.rows.map(async ({ photo, ...item }) => {
        let photo_url = null;

        if (photo) {
          try {
            photo_url = await getPrivateFileUrl(photo);
          } catch (error) {
            console.error("DIRECTORY PHOTO URL ERROR:", error.message);
          }
        }

        return { ...item, photo_url };
      }),
    );

    return res.json({
      success: true,
      data,
    });
  } catch (error) {
    console.error("GET DIRECTORY ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Gagal mengambil daftar karyawan.",
    });
  }
};
