const pool = require("../config/db");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const {
  uploadToStorage,
  deleteFromStorage,
} = require("../services/storageService");
const {
  invalidateEmployeePhotoCache,
} = require("../services/faceRecognitionService");
const { getPrivateFileUrl } = require("../services/storageService");

exports.login = async (req, res) => {
  const { email, password } = req.body;
  let client;

  try {
    const result = await pool.query(
      `
      SELECT u.*, r.name AS role_name
      FROM users u
      JOIN roles r ON r.id = u.role_id
      WHERE u.email = $1
      `,
      [email],
    );

    if (result.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: "Email tidak ditemukan",
      });
    }

    const user = result.rows[0];

    if (user.status !== true) {
      return res.status(403).json({
        success: false,
        message: "Akun belum aktif. Hubungi Divisi HRD.",
      });
    }

    const valid = await bcrypt.compare(password, user.password);

    if (!valid) {
      return res.status(401).json({
        success: false,
        message: "Password salah",
      });
    }

    const isEmployee = String(user.role_name).toLowerCase() === "employee";

    client = await pool.connect();

    await client.query("BEGIN");

    if (isEmployee) {
      await client.query("SELECT pg_advisory_xact_lock($1::bigint)", [user.id]);

      const active = await client.query(
        `
        SELECT session_id
        FROM active_sessions
        WHERE user_id = $1
          AND expires_at > NOW()
        `,
        [user.id],
      );

      if (active.rows.length > 0) {
        await client.query("ROLLBACK");

        return res.status(409).json({
          success: false,
          message:
            "The account is currently logged in on another device. Please log out first.",
        });
      }
    }

    const sessionId = crypto.randomUUID();
    await client.query(
      `
  INSERT INTO active_sessions (
    user_id,
    session_id,
    created_at,
    last_activity_at,
    expires_at
  )
  VALUES (
    $1, $2, NOW(), NOW(),
    NOW() + ($3 * INTERVAL '1 day')
  )
  ON CONFLICT (user_id)
  DO UPDATE SET
    session_id = EXCLUDED.session_id,
    created_at = NOW(),
    last_activity_at = NOW(),
    expires_at = EXCLUDED.expires_at
  `,
      [user.id, sessionId, isEmployee ? 30 : 1],
    );

    await client.query("COMMIT");

    const token = jwt.sign(
      {
        id: user.id,
        role_id: user.role_id,
        role: user.role_name,
        sessionId,
      },
      process.env.JWT_SECRET,
      {
        expiresIn: isEmployee ? "30d" : "1d",
      },
    );

    return res.json({
      success: true,
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role_id: user.role_id,
        role: user.role_name,
      },
    });
  } catch (err) {
    if (client) {
      try {
        await client.query("ROLLBACK");
      } catch (_) {}
    }

    console.error("Login error:", err);

    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
    });
  } finally {
    if (client) client.release();
  }
};

// controllers/authController.js

exports.recordActivity = async (req, res) => {
  try {
    // Pencatatan aktivitas hanya untuk Admin
    if (String(req.user.role).toLowerCase() !== "admin") {
      return res.json({ success: true });
    }

    const result = await pool.query(
      `
      UPDATE active_sessions
      SET last_activity_at = NOW()
      WHERE user_id = $1
        AND session_id = $2
        AND expires_at > NOW()
        AND last_activity_at > NOW() - INTERVAL '1 hour'
      RETURNING session_id
      `,
      [req.user.id, req.user.sessionId],
    );

    if (result.rowCount === 0) {
      return res.status(401).json({
        success: false,
        message: "Sesi berakhir. Silakan login kembali.",
      });
    }

    return res.json({ success: true });
  } catch (err) {
    console.error("Record activity error:", err);

    return res.status(500).json({
      success: false,
      message: "Gagal mencatat aktivitas",
    });
  }
};

exports.logout = async (req, res) => {
  try {
    if (req.user.role?.toLowerCase() === "employee") {
      await pool.query(
        `
  DELETE FROM active_sessions
  WHERE user_id = $1
    AND session_id = $2
  `,
        [req.user.id, req.user.sessionId],
      );
    }

    return res.json({
      success: true,
      message: "Logout berhasil",
    });
  } catch (err) {
    console.error("Logout error:", err);

    return res.status(500).json({
      success: false,
      message: "Gagal logout",
    });
  }
};

exports.me = async (req, res) => {
  try {
    const result = await pool.query(
      `
      SELECT
        u.id,
        u.role_id,
        r.name AS role,
        u.nik,
        u.personal_email,
        u.phone,
        u.address,
        u.place_of_birth,
        u.date_of_birth,
        u.gender,
        u.bank_name,
        u.bank_account_number,
        u.name,
        u.email,
        u.department,
        u.position,
        u.photo,
        u.status,
        u.nip,
        u.face_enrolled_at,
        (
          u.face_embedding IS NOT NULL
          AND u.face_enrolled_at IS NOT NULL
        ) AS face_enrolled
      FROM users u
      JOIN roles r ON r.id = u.role_id
      WHERE u.id = $1
      `,
      [req.user.id],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "User tidak ditemukan",
      });
    }

    const user = result.rows[0];

    let photoUrl = null;

    if (user.photo) {
      try {
        photoUrl = await getPrivateFileUrl(user.photo);
      } catch (photoError) {
        console.error("Gagal membuat URL foto profil:", photoError.message);
      }
    }

    return res.json({
      success: true,
      user: {
        ...user,
        photo_url: photoUrl,
      },
    });
  } catch (err) {
    console.error("GET PROFILE ERROR:", err);

    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
    });
  }
};

// Import lainnya tetap ada di bagian atas file.

const employeeDocumentFields = [
  "photo",
  "ktp",
  "npwp",
  "bpjs_kesehatan",
  "bpjs_tk",
  "kk",
];

async function uploadEmployeeDocuments(files) {
  const paths = {};
  const uploadedKeys = [];

  try {
    for (const field of employeeDocumentFields) {
      const file = files?.[field]?.[0];

      if (!file) {
        paths[field] = null;
        continue;
      }

      const folder = field === "photo" ? "photos" : field;

      const key = await uploadToStorage(file, folder);

      paths[field] = key;
      uploadedKeys.push(key);
    }

    return { paths, uploadedKeys };
  } catch (error) {
    await Promise.allSettled(uploadedKeys.map((key) => deleteFromStorage(key)));

    throw error;
  }
}

async function cleanupUploadedDocuments(keys) {
  await Promise.allSettled(keys.map((key) => deleteFromStorage(key)));
}

exports.createEmployee = async (req, res) => {
  const client = await pool.connect();

  let uploadedKeys = [];
  let transactionStarted = false;
  let committed = false;

  try {
    const {
      nik,
      name,
      email,
      phone,
      department_id,
      role_id,
      working_hours_setting_id,
      job_description,
      join_date,
      address,
      employee_type,
      contract_start_date,
      contract_end_date,
      company_id,
      leader_id,
      bank_name,
      bank_account_number,
    } = req.body;

    // VALIDASI
    if (
      !nik ||
      !name ||
      !email ||
      !department_id ||
      !role_id ||
      !working_hours_setting_id
    ) {
      return res.status(400).json({
        success: false,
        message:
          "NIK, nama, email, department, jabatan, dan jadwal kerja wajib diisi",
      });
    }

    if (!/^\d{16}$/.test(nik)) {
      return res.status(400).json({
        success: false,
        message: "NIK harus terdiri dari 16 digit",
      });
    }

    // CEK NIK / EMAIL
    const existing = await pool.query(
      `
      SELECT id
      FROM users
      WHERE nik = $1 OR email = $2
      LIMIT 1
      `,
      [nik, email],
    );

    if (existing.rows.length > 0) {
      return res.status(400).json({
        success: false,
        message: "NIK or email is already registered",
      });
    }

    // VALIDASI DEPARTMENT
    const departmentCheck = await pool.query(
      `
      SELECT id, name
      FROM departments
      WHERE id = $1 AND is_active = TRUE
      LIMIT 1
      `,
      [department_id],
    );

    if (departmentCheck.rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Department is invalid or inactive",
      });
    }

    // VALIDASI ROLE
    const roleCheck = await pool.query(
      `
      SELECT id, name
      FROM roles
      WHERE id = $1
      LIMIT 1
      `,
      [role_id],
    );

    if (roleCheck.rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Role is invalid",
      });
    }

    const departmentName = departmentCheck.rows[0].name;
    const roleName = roleCheck.rows[0].name;

    // VALIDASI WORKING HOURS
    const workingHoursCheck = await pool.query(
      `
      SELECT id
      FROM working_hours_settings
      WHERE id = $1
        AND is_active = TRUE
      LIMIT 1
      `,
      [working_hours_setting_id],
    );

    if (workingHoursCheck.rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Working hours setting is invalid or inactive.",
      });
    }

    const defaultPassword = `so-mak${nik.slice(-4)}`;
    const hashedPassword = await bcrypt.hash(defaultPassword, 10);

    // UPLOAD FILE KE NEON
    const uploaded = await uploadEmployeeDocuments(req.files);

    uploadedKeys = uploaded.uploadedKeys || [];
    const paths = uploaded.paths || {};

    // TRANSACTION
    await client.query("BEGIN");
    transactionStarted = true;

    const result = await client.query(
      `
      INSERT INTO users (
        role_id,
        department_id,
        nik,
        name,
        email,
        password,
        phone,
        department,
        position,
        job_description,
        photo,
        ktp,
        npwp,
        bpjs_kesehatan,
        bpjs_tk,
        kk,
        join_date,
        address,
        status,
        employee_type,
        contract_start_date,
        contract_end_date,
        company_id,
        leader_id,
        working_hours_setting_id,
        bank_name,
        bank_account_number
      )
      VALUES (
        $1, $2, $3, $4, $5, $6, $7,
        $8, $9, $10, $11, $12, $13,
        $14, $15, $16, $17, $18, TRUE,
        $19, $20, $21, $22, $23, $24,
        $25, $26
      )
      RETURNING *
      `,
      [
        role_id,
        department_id,
        nik,
        name,
        email,
        hashedPassword,
        phone || null,
        departmentName,
        roleName,
        job_description || null,
        paths.photo || null,
        paths.ktp || null,
        paths.npwp || null,
        paths.bpjs_kesehatan || null,
        paths.bpjs_tk || null,
        paths.kk || null,
        join_date || null,
        address || null,
        employee_type || "TETAP",
        contract_start_date || null,
        contract_end_date || null,
        company_id || null,
        leader_id || null,
        working_hours_setting_id,
        bank_name?.trim() || null,
        bank_account_number?.trim() || null,
      ],
    );

    await client.query("COMMIT");
    committed = true;
    transactionStarted = false;

    // KIRIM EMAIL
    try {
      await sendEmail({
        to: email,
        subject: "Attendance Account Successfully Created",
        html: `
          <div style="
            font-family: Arial, sans-serif;
            max-width: 600px;
            margin: auto;
            padding: 24px;
            color: #333;
          ">
            <h2 style="margin-bottom: 20px;">
              Akun Aplikasi Absensi
            </h2>

            <p>Halo <strong>${name}</strong>,</p>

            <p>
              Akun Anda telah berhasil dibuat oleh administrator.
            </p>

            <div style="
              background: #f4f6f8;
              padding: 18px;
              border-radius: 8px;
              margin: 20px 0;
            ">
              <p style="margin: 6px 0;">
                <strong>Email:</strong> ${email}
              </p>

              <p style="margin: 6px 0;">
                <strong>Password sementara:</strong>
                ${defaultPassword}
              </p>
            </div>

            <p>
              Silakan gunakan email dan password sementara tersebut
              untuk login ke Aplikasi Attend.
            </p>

            <p>
              Setelah berhasil login, segera ubah password Anda
              demi keamanan akun.
            </p>

            <p style="
              color: #777;
              font-size: 13px;
              margin-top: 30px;
            ">
              Jangan bagikan password ini kepada orang lain.
            </p>

            <hr style="
              border: 0;
              border-top: 1px solid #ddd;
              margin: 25px 0;
            ">

            <p style="
              font-size: 12px;
              color: #888;
            ">
              Email ini dikirim otomatis oleh sistem Attendance.
            </p>
          </div>
        `,
      });
    } catch (emailError) {
      console.error("SEND EMPLOYEE EMAIL ERROR:", emailError);
    }

    return res.status(201).json({
      success: true,
      message:
        "Karyawan berhasil dibuat dan password sementara dikirim ke email.",
      data: result.rows[0],
    });
  } catch (err) {
    if (transactionStarted) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("ROLLBACK ERROR:", rollbackError);
      }
    }

    if (!committed && uploadedKeys.length > 0) {
      await cleanupUploadedDocuments(uploadedKeys);
    }

    console.error("CREATE EMPLOYEE ERROR:", err);

    return res.status(500).json({
      success: false,
      message: "Gagal membuat karyawan",
    });
  } finally {
    client.release();
  }
};

// exports.getEmployees = async (req, res) => {
//   try {
//     const result = await pool.query(`
//             SELECT
//                 u.id,
//                 u.nik,
//                 u.name,
//                 u.email,
//                 u.company_email,
//                 u.phone,
//                 u.department,
//                 u.nip,
//                   u.company_id,
//                   c.name AS company_name,
//                   u.placement,
//                   u.job_level,
//                 u.position,
//                 u.photo,
//                 u.status,
//                 u.employee_type,
//                 u.contract_start_date,
//                 u.contract_end_date,
//                 u.join_date,
//                 u.address,
//                 u.office_location_id,
//                 u.leader_id,
//                 u.ktp,
//                 u.npwp,
//                 u.bpjs_kesehatan,
//                 u.bpjs_tk,
//                 u.kk
//             FROM users u
//             LEFT JOIN companies c ON u.company_id = c.id
//            WHERE (u.role_id = 3 OR u.nip IS NOT NULL)
//             ORDER BY u.name ASC
//         `);

//     return res.json({
//       success: true,
//       data: result.rows,
//     });
//   } catch (err) {
//     console.error("GET EMPLOYEES ERROR:", err);

//     return res.status(500).json({
//       success: false,
//       message: "Gagal mengambil data karyawan",
//     });
//   }
// };

exports.getEmployees = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        u.id,
        u.role_id,
        u.nik,
        u.name,
        u.email,
        u.company_email,
        u.phone,
        u.leader_id,

        -- Department
        u.department_id,
        d.name AS department_name,
        u.department,

        -- Position / Role
        r.name AS role_name,
        u.position,

        u.nip,
        u.company_id,
        c.name AS company_name,
        u.placement,
        u.job_level,

        u.job_description,
        u.photo,
        u.status,
        u.employee_type,
        u.contract_start_date,
        u.contract_end_date,
        u.join_date,

        -- Bank Account
        u.bank_name,
        u.bank_account_number,

        -- Working Hours
        u.working_hours_setting_id,

        -- Documents
        u.ktp,
        u.npwp,
        u.bpjs_kesehatan,
        u.bpjs_tk,
        u.kk

      FROM users u

      LEFT JOIN companies c
        ON u.company_id = c.id

      LEFT JOIN roles r
        ON u.role_id = r.id

      LEFT JOIN departments d
        ON u.department_id = d.id

      WHERE (
    u.role_id = 3
    OR u.role_id = 5
    OR u.nip IS NOT NULL
    OR LOWER(TRIM(r.name)) = 'manager'
)
AND COALESCE(u.is_system_account, FALSE) = FALSE

      ORDER BY u.name ASC
    `);

    const employees = await Promise.all(
      result.rows.map(async (employee) => {
        let photoUrl = null;

        if (employee.photo) {
          try {
            photoUrl = await getPrivateFileUrl(employee.photo);
          } catch (photoError) {
            console.error(
              `Gagal membuat URL foto karyawan ID ${employee.id}:`,
              photoError.message,
            );
          }
        }

        return {
          ...employee,
          photoUrl,
        };
      }),
    );

    return res.json({
      success: true,
      data: employees,
    });
  } catch (err) {
    console.error("GET EMPLOYEES ERROR:", err);

    return res.status(500).json({
      success: false,
      message: "Gagal mengambil data karyawan",
    });
  }
};

exports.updateEmployee = async (req, res) => {
  let uploadedKeys = [];

  try {
    const { id } = req.params;

    // AMBIL DATA EMPLOYEE LAMA
    const oldEmployeeResult = await pool.query(
      `
      SELECT
        id,
        photo,
        working_hours_setting_id
      FROM users
      WHERE id = $1
      `,
      [id],
    );

    if (oldEmployeeResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Employee Not Found",
      });
    }

    const oldEmployee = oldEmployeeResult.rows[0];
    const oldPhoto = oldEmployee.photo;

    // AMBIL REQUEST BODY
    const {
      nik,
      name,
      email,
      phone,
      department_id,
      role_id,
      job_description,
      working_hours_setting_id,
      effective_date,
      join_date,
      address,
      employee_type,
      contract_start_date,
      contract_end_date,
      company_id,
      leader_id,
      bank_name,
      bank_account_number,
    } = req.body;

    // VALIDASI DEPARTMENT
    if (!department_id) {
      return res.status(400).json({
        success: false,
        message: "Department wajib dipilih.",
      });
    }

    const departmentCheck = await pool.query(
      `
      SELECT id, name
      FROM departments
      WHERE id = $1
        AND is_active = TRUE
      LIMIT 1
      `,
      [department_id],
    );

    if (departmentCheck.rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Department tidak valid atau tidak aktif.",
      });
    }

    const departmentName = departmentCheck.rows[0].name;

    // VALIDASI POSITION / ROLE
    if (!role_id) {
      return res.status(400).json({
        success: false,
        message: "Position wajib dipilih.",
      });
    }

    const roleCheck = await pool.query(
      `
      SELECT id, name
      FROM roles
      WHERE id = $1
      LIMIT 1
      `,
      [role_id],
    );

    if (roleCheck.rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Jabatan tidak valid.",
      });
    }

    const roleName = roleCheck.rows[0].name;

    // WORKING HOURS
    const effectiveWorkingHoursId =
      working_hours_setting_id || oldEmployee.working_hours_setting_id;

    if (effectiveWorkingHoursId) {
      const workingHoursCheck = await pool.query(
        `
        SELECT id
        FROM working_hours_settings
        WHERE id = $1
          AND is_active = TRUE
        LIMIT 1
        `,
        [effectiveWorkingHoursId],
      );

      if (workingHoursCheck.rows.length === 0) {
        return res.status(400).json({
          success: false,
          message: "Jadwal kerja tidak valid atau tidak aktif.",
        });
      }
    } else {
      return res.status(400).json({
        success: false,
        message: "Working Hours belum tersedia untuk karyawan ini.",
      });
    }

    // UPLOAD DOKUMEN KE NEON
    const uploaded = await uploadEmployeeDocuments(req.files);

    uploadedKeys = uploaded.uploadedKeys || [];
    const paths = uploaded.paths || {};

    // VALIDASI JENIS KARYAWAN
    const contractTypes = [
      "PROBATION",
      "KONTRAK_3_BULAN",
      "KONTRAK_6_BULAN",
      "KONTRAK_12_BULAN",
      "KONTRAK_INTERN",
    ];

    const isContract = contractTypes.includes(employee_type);
    const scheduleEffectiveDate =
      effective_date ||
      new Date().toLocaleDateString("en-CA", {
        timeZone: "Asia/Jakarta",
      });

    if (!/^\d{4}-\d{2}-\d{2}$/.test(scheduleEffectiveDate)) {
      await cleanupUploadedDocuments(uploadedKeys);

      return res.status(400).json({
        success: false,
        message: "Tanggal efektif jadwal tidak valid.",
      });
    }
    // ============================================
    // UPDATE EMPLOYEE + WORK SCHEDULE HISTORY
    // ============================================

    const client = await pool.connect();

    let transactionStarted = false;

    try {
      await client.query("BEGIN");
      transactionStarted = true;

      // Lock employee supaya tidak bentrok dengan proses attendance
      await client.query("SELECT pg_advisory_xact_lock(17001, $1::integer)", [
        id,
      ]);

      const employeeLock = await client.query(
        `
    SELECT id, working_hours_setting_id
    FROM users
    WHERE id = $1
    FOR UPDATE
    `,
        [id],
      );

      if (!employeeLock.rows.length) {
        throw new Error("Employee Not Found");
      }

      const oldScheduleId = employeeLock.rows[0].working_hours_setting_id;

      // Validasi jadwal baru
      const newScheduleCheck = await client.query(
        `
    SELECT id
    FROM working_hours_settings
    WHERE id = $1
      AND is_active = TRUE
    LIMIT 1
    `,
        [effectiveWorkingHoursId],
      );

      if (!newScheduleCheck.rows.length) {
        throw new Error("Jadwal kerja baru tidak valid atau tidak aktif.");
      }

      // Seed jadwal lama jika belum memiliki history
      const historyExists = await client.query(
        `
    SELECT id
    FROM employee_work_schedule_history
    WHERE user_id = $1
    LIMIT 1
    `,
        [id],
      );

      if (historyExists.rows.length === 0 && oldScheduleId) {
        const oldSchedule = await client.query(
          `
      SELECT effective_date
      FROM working_hours_settings
      WHERE id = $1
      `,
          [oldScheduleId],
        );

        if (!oldSchedule.rows.length) {
          throw new Error("Jadwal kerja lama tidak ditemukan.");
        }

        const oldEffectiveDate = oldSchedule.rows[0].effective_date;

        const seedResult = await client.query(
          `
      INSERT INTO employee_work_schedule_history (
        user_id,
        working_hours_setting_id,
        effective_from,
        created_by
      )
      VALUES (
        $1,
        $2,
        $3::date,
        $4
      )
      `,
          [id, oldScheduleId, oldEffectiveDate, req.user.id],
        );
      }

      // Update history hanya jika jadwal memang berubah
      if (Number(oldScheduleId) !== Number(effectiveWorkingHoursId)) {
        // Pastikan tidak ada jadwal lain pada atau setelah tanggal efektif
        const futureHistory = await client.query(
          `
          SELECT id, effective_from
          FROM employee_work_schedule_history
          WHERE user_id = $1
            AND effective_from >= $2::date
          ORDER BY effective_from ASC
          LIMIT 1
          `,
          [id, scheduleEffectiveDate],
        );

        if (futureHistory.rows.length > 0) {
          throw new Error(
            "Sudah ada riwayat jadwal pada atau setelah tanggal efektif tersebut. Periksa tanggal efektif.",
          );
        }

        // Tutup jadwal sebelumnya pada H-1
        await client.query(
          `
          UPDATE employee_work_schedule_history
          SET effective_until = $2::date - 1
          WHERE user_id = $1
            AND effective_from < $2::date
            AND (
              effective_until IS NULL
              OR effective_until >= $2::date
            )
          `,
          [id, scheduleEffectiveDate],
        );

        // Simpan jadwal baru
        await client.query(
          `
          INSERT INTO employee_work_schedule_history (
            user_id,
            working_hours_setting_id,
            effective_from,
            created_by
          )
          VALUES ($1, $2, $3::date, $4)
          `,
          [id, effectiveWorkingHoursId, scheduleEffectiveDate, req.user.id],
        );
      }

      // Update seluruh data karyawan
      const result = await client.query(
        `
    UPDATE users
    SET
      nik = $1,
      name = $2,
      email = $3,
      phone = $4,

      department = $5,
      department_id = $6,

      position = $7,
      role_id = $8,

      join_date = $9,
      address = $10,
      employee_type = $11,

      contract_start_date = $12,
      contract_end_date = $13,

      company_id = $14,
      leader_id = $15,

      job_description = $16,
      working_hours_setting_id = $17,

      photo = COALESCE($18, photo),

      face_embedding = CASE
        WHEN $18 IS NOT NULL THEN NULL
        ELSE face_embedding
      END,

      face_enrolled_at = CASE
        WHEN $18 IS NOT NULL THEN NULL
        ELSE face_enrolled_at
      END,

      ktp = COALESCE($19, ktp),
      npwp = COALESCE($20, npwp),
      bpjs_kesehatan = COALESCE($21, bpjs_kesehatan),
      bpjs_tk = COALESCE($22, bpjs_tk),
      kk = COALESCE($23, kk),

      bank_name = $24,
      bank_account_number = $25,

      updated_at = NOW()

    WHERE id = $26

    RETURNING *
    `,
        [
          nik,
          name,
          email,
          phone,

          departmentName,
          department_id,

          roleName,
          role_id,

          join_date || null,
          address || null,
          employee_type,

          isContract ? contract_start_date || null : null,
          isContract ? contract_end_date || null : null,

          company_id || null,
          leader_id || null,

          job_description || null,
          effectiveWorkingHoursId,

          paths.photo || null,
          paths.ktp || null,
          paths.npwp || null,
          paths.bpjs_kesehatan || null,
          paths.bpjs_tk || null,
          paths.kk || null,

          bank_name?.trim() || null,
          bank_account_number?.trim() || null,

          id,
        ],
      );

      if (!result.rows.length) {
        throw new Error("Employee Not Found");
      }

      await client.query("COMMIT");
      transactionStarted = false;

      // INVALIDATE PHOTO CACHE
      if (paths.photo) {
        invalidateEmployeePhotoCache(oldPhoto);
      }

      return res.status(200).json({
        success: true,
        message: "Data karyawan berhasil diperbarui.",
        data: result.rows[0],
      });
    } catch (error) {
      if (transactionStarted) {
        await client.query("ROLLBACK");
        transactionStarted = false;
      }

      throw error;
    } finally {
      client.release();
    }

    // INVALIDATE PHOTO CACHE
    if (paths.photo) {
      invalidateEmployeePhotoCache(oldPhoto);
    }

    return res.status(200).json({
      success: true,
      message: "Data karyawan berhasil diperbarui.",
      data: result.rows[0],
    });
  } catch (err) {
    if (uploadedKeys.length > 0) {
      try {
        await cleanupUploadedDocuments(uploadedKeys);
      } catch (cleanupError) {
        console.error("CLEANUP UPLOAD ERROR:", cleanupError);
      }
    }

    console.error("UPDATE EMPLOYEE ERROR:", err);
    console.error("ERROR CODE:", err.code);
    console.error("ERROR DETAIL:", err.detail);

    return res.status(500).json({
      success: false,
      message: "Gagal memperbarui data karyawan.",
      error: err.message,
    });
  }
};

exports.getRoles = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        id,
        name
      FROM roles
      ORDER BY id ASC
    `);

    return res.status(200).json({
      success: true,
      data: result.rows,
    });
  } catch (err) {
    console.error("GET ROLES ERROR:", err);

    return res.status(500).json({
      success: false,
      message: "Gagal mengambil data jabatan",
    });
  }
};

exports.getDepartments = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT id, name
      FROM departments
      WHERE is_active = TRUE
      ORDER BY name ASC
    `);

    return res.json({
      success: true,
      data: result.rows,
    });
  } catch (err) {
    console.error("GET DEPARTMENTS ERROR:", err);

    return res.status(500).json({
      success: false,
      message: "Gagal mengambil data department",
    });
  }
};

exports.getPositions = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT DISTINCT TRIM(position) AS position
      FROM users
      WHERE position IS NOT NULL
        AND TRIM(position) <> ''
      ORDER BY position ASC
    `);

    return res.json({
      success: true,
      data: result.rows,
    });
  } catch (err) {
    console.error("GET POSITIONS ERROR:", err);

    return res.status(500).json({
      success: false,
      message: "Gagal mengambil data posisi",
    });
  }
};

exports.deactivateEmployee = async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      `
            UPDATE users
            SET
                status = false,
                updated_at = NOW()
            WHERE id = $1
             
            RETURNING
                id,
                name,
                email,
                status
            `,
      [id],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Employee Not Found",
      });
    }

    return res.json({
      success: true,
      message: "Karyawan berhasil dinonaktifkan",
      data: result.rows[0],
    });
  } catch (err) {
    console.error("DEACTIVATE EMPLOYEE ERROR:", err);

    return res.status(500).json({
      success: false,
      message: "Gagal menonaktifkan karyawan",
    });
  }
};

exports.activateEmployee = async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      `
            UPDATE users
            SET
                status = true,
                updated_at = NOW()
                
            WHERE id = $1
            RETURNING
                id,
                name,
                email,
                status
            `,
      [id],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Employee Not Found",
      });
    }

    return res.json({
      success: true,
      message: "Karyawan berhasil diaktifkan",
      data: result.rows[0],
    });
  } catch (err) {
    console.error("ACTIVATE EMPLOYEE ERROR:", err);

    return res.status(500).json({
      success: false,
      message: "Gagal mengaktifkan karyawan",
    });
  }
};

exports.forgotPassword = async (req, res) => {
  try {
    const { email, nik_last4 } = req.body;

    if (
      typeof email !== "string" ||
      typeof nik_last4 !== "string" ||
      !email.trim() ||
      !/^\d{4}$/.test(nik_last4)
    ) {
      return res.status(400).json({
        success: false,
        message: "Email dan 4 digit terakhir NIK wajib diisi.",
      });
    }

    const result = await pool.query(
      `
      SELECT id
      FROM users
      WHERE LOWER(email) = LOWER($1)
        AND RIGHT(nik, 4) = $2
        AND status = TRUE
      LIMIT 1
      `,
      [email.trim(), nik_last4],
    );

    if (result.rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Verifikasi gagal. Periksa kembali data Anda.",
      });
    }

    const resetToken = crypto.randomBytes(32).toString("hex");
    const expires = new Date(Date.now() + 15 * 60 * 1000);

    await pool.query(
      `
      UPDATE users
      SET reset_password_token = $1,
          reset_password_expires = $2,
          updated_at = NOW()
      WHERE id = $3
      `,
      [resetToken, expires, result.rows[0].id],
    );

    return res.json({
      success: true,
      message: "Verifikasi berhasil.",
      resetToken,
    });
  } catch (err) {
    console.error("FORGOT PASSWORD ERROR:", err);

    return res.status(500).json({
      success: false,
      message: "Gagal memproses reset password.",
    });
  }
};

exports.resetPassword = async (req, res) => {
  try {
    const { token, password, password_confirmation } = req.body;

    if (
      typeof token !== "string" ||
      !token ||
      typeof password !== "string" ||
      typeof password_confirmation !== "string"
    ) {
      return res.status(400).json({
        success: false,
        message: "Data reset password tidak lengkap.",
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password minimal 8 karakter.",
      });
    }

    if (password !== password_confirmation) {
      return res.status(400).json({
        success: false,
        message: "Konfirmasi password tidak sama.",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const result = await pool.query(
      `
      UPDATE users
      SET password = $1,
          reset_password_token = NULL,
          reset_password_expires = NULL,
          updated_at = NOW()
      WHERE reset_password_token = $2
        AND reset_password_expires > NOW()
        AND status = TRUE
      RETURNING id
      `,
      [hashedPassword, token],
    );

    if (result.rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Token reset tidak valid atau sudah kedaluwarsa.",
      });
    }

    return res.json({
      success: true,
      message: "Password berhasil diubah. Silakan login kembali.",
    });
  } catch (err) {
    console.error("RESET PASSWORD ERROR:", err);

    return res.status(500).json({
      success: false,
      message: "Gagal mengubah password.",
    });
  }
};

exports.getFaceEnrollmentStatus = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         (face_embedding IS NOT NULL AND face_enrolled_at IS NOT NULL)
           AS face_enrolled,
         (photo IS NOT NULL AND photo <> '') AS has_reference_photo
       FROM users
       WHERE id = $1 AND status = TRUE`,
      [req.user.id],
    );

    if (!result.rows.length) {
      return res.status(404).json({
        success: false,
        message: "Employee Not Found Or Account Deactive.",
      });
    }

    return res.json({
      success: true,
      data: result.rows[0],
    });
  } catch (err) {
    console.error("FACE ENROLLMENT STATUS ERROR:", err);

    return res.status(500).json({
      success: false,
      message: "Gagal memeriksa status registrasi wajah.",
    });
  }
};

exports.getEmployeeJobDescriptions = async (req, res) => {
  try {
    const { nip } = req.params;
    const { frequency } = req.query;

    const allowedFrequencies = [
      "Daily",
      "Weekly",
      "Monthly",
      "Yearly",
      "Ad-hoc",
    ];

    if (frequency && !allowedFrequencies.includes(frequency)) {
      return res.status(400).json({
        success: false,
        message: "Frekuensi Job Description tidak valid.",
      });
    }

    const values = [nip];

    let sql = `
      SELECT
        jd.id,
        jd.employee_nip,
        jd.frequency,
        jd.task_number,
        jd.title,
        jd.description,
        jd.minutes,
        jd.hours,
        jd.created_at,
        jd.updated_at,
        jd.created_by,
        jd.updated_by,
        creator.name AS created_by_name,
        updater.name AS updated_by_name
      FROM employee_job_descriptions jd
      LEFT JOIN users creator
        ON creator.id = jd.created_by
      LEFT JOIN users updater
        ON updater.id = jd.updated_by
      WHERE jd.employee_nip = $1
    `;

    if (frequency) {
      values.push(frequency);
      sql += ` AND jd.frequency = $2`;
    }

    sql += `
      ORDER BY
        CASE jd.frequency
          WHEN 'Daily' THEN 1
          WHEN 'Weekly' THEN 2
          WHEN 'Monthly' THEN 3
          WHEN 'Yearly' THEN 4
          WHEN 'Ad-hoc' THEN 5
          ELSE 6
        END,
        jd.id ASC
    `;

    const result = await pool.query(sql, values);

    return res.json({
      success: true,
      data: result.rows,
    });
  } catch (err) {
    console.error("GET JOB DESCRIPTIONS ERROR:", err);

    return res.status(500).json({
      success: false,
      message: "Gagal mengambil Job Description.",
    });
  }
};

exports.createEmployeeJobDescription = async (req, res) => {
  try {
    const { nip } = req.params;

    const { frequency, task_number, title, description, minutes, hours } =
      req.body;

    const createdBy = req.user?.id;

    const allowedFrequencies = [
      "Daily",
      "Weekly",
      "Monthly",
      "Yearly",
      "Ad-hoc",
    ];

    if (!createdBy) {
      return res.status(401).json({
        success: false,
        message: "Identitas pengguna tidak ditemukan.",
      });
    }

    if (!nip) {
      return res.status(400).json({
        success: false,
        message: "NIP karyawan wajib diisi.",
      });
    }

    if (
      !allowedFrequencies.includes(frequency) ||
      typeof title !== "string" ||
      !title.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Kategori dan judul tugas wajib diisi dengan benar.",
      });
    }

    const parseDuration = (value) => {
      if (value === null || value === undefined || value === "") {
        return null;
      }

      const parsed = Number(value);

      return Number.isFinite(parsed) && parsed >= 0 ? parsed : NaN;
    };

    const parsedMinutes = parseDuration(minutes);
    const parsedHours = parseDuration(hours);

    if (
      (parsedMinutes !== null &&
        (!Number.isInteger(parsedMinutes) || Number.isNaN(parsedMinutes))) ||
      (parsedHours !== null &&
        (!Number.isFinite(parsedHours) || Number.isNaN(parsedHours))) ||
      (parsedMinutes === null && parsedHours === null)
    ) {
      return res.status(400).json({
        success: false,
        message: "Isi durasi menit atau jam dengan angka yang valid.",
      });
    }

    const result = await pool.query(
      `
        INSERT INTO employee_job_descriptions (
          employee_nip,
          frequency,
          task_number,
          title,
          description,
          minutes,
          hours,
          created_by
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        RETURNING *
      `,
      [
        nip,
        frequency,
        task_number?.trim() || null,
        title.trim(),
        description?.trim() || null,
        parsedMinutes,
        parsedHours,
        createdBy,
      ],
    );

    return res.status(201).json({
      success: true,
      message: "Job Description berhasil ditambahkan.",
      data: result.rows[0],
    });
  } catch (err) {
    console.error("CREATE JOB DESCRIPTION ERROR:", err);

    if (err.code === "23503") {
      return res.status(400).json({
        success: false,
        message: "Data karyawan atau HR tidak ditemukan.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Gagal menambahkan Job Description.",
    });
  }
};
exports.updateEmployeeJobDescription = async (req, res) => {
  try {
    const { nip, id } = req.params;
    const { frequency, task_number, title, description, minutes, hours } =
      req.body;

    const updatedBy = req.user?.id;

    const allowedFrequencies = [
      "Daily",
      "Weekly",
      "Monthly",
      "Yearly",
      "Ad-hoc",
    ];

    if (!updatedBy) {
      return res.status(401).json({
        success: false,
        message: "Identitas pengguna tidak ditemukan.",
      });
    }

    if (
      !allowedFrequencies.includes(frequency) ||
      typeof title !== "string" ||
      !title.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Kategori dan judul tugas wajib diisi dengan benar.",
      });
    }

    const parseDuration = (value) => {
      if (value === null || value === undefined || value === "") {
        return null;
      }

      const parsed = Number(value);
      return Number.isFinite(parsed) && parsed >= 0 ? parsed : NaN;
    };

    const parsedMinutes = parseDuration(minutes);
    const parsedHours = parseDuration(hours);

    if (
      (parsedMinutes !== null &&
        (!Number.isInteger(parsedMinutes) || Number.isNaN(parsedMinutes))) ||
      (parsedHours !== null &&
        (!Number.isFinite(parsedHours) || Number.isNaN(parsedHours))) ||
      (parsedMinutes === null && parsedHours === null)
    ) {
      return res.status(400).json({
        success: false,
        message: "Isi durasi menit atau jam dengan angka yang valid.",
      });
    }

    const result = await pool.query(
      `
        UPDATE employee_job_descriptions
        SET
          frequency = $1,
          task_number = $2,
          title = $3,
          description = $4,
          minutes = $5,
          hours = $6,
          updated_by = $7,
          updated_at = NOW()
        WHERE id = $8
          AND employee_nip = $9
        RETURNING *
      `,
      [
        frequency,
        task_number?.trim() || null,
        title.trim(),
        description?.trim() || null,
        parsedMinutes,
        parsedHours,
        updatedBy,
        id,
        nip,
      ],
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Job Description tidak ditemukan.",
      });
    }

    return res.json({
      success: true,
      message: "Job Description berhasil diperbarui.",
      data: result.rows[0],
    });
  } catch (err) {
    console.error("UPDATE JOB DESCRIPTION ERROR:", err);

    if (err.code === "23503") {
      return res.status(400).json({
        success: false,
        message: "Data HR tidak ditemukan.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Gagal memperbarui Job Description.",
    });
  }
};
exports.changePassword = async (req, res) => {
  try {
    const { current_password, new_password, confirm_password } = req.body;

    if (!current_password || !new_password || !confirm_password) {
      return res.status(400).json({
        success: false,
        message: "Semua kolom password wajib diisi.",
      });
    }

    if (new_password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password baru minimal 8 karakter.",
      });
    }

    if (new_password !== confirm_password) {
      return res.status(400).json({
        success: false,
        message: "Konfirmasi password tidak sama.",
      });
    }

    if (current_password === new_password) {
      return res.status(400).json({
        success: false,
        message: "Password baru harus berbeda dari password lama.",
      });
    }

    const result = await pool.query(
      `SELECT password FROM users WHERE id = $1 AND status = TRUE`,
      [req.user.id],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "User tidak ditemukan.",
      });
    }

    const valid = await bcrypt.compare(
      current_password,
      result.rows[0].password,
    );

    if (!valid) {
      return res.status(400).json({
        success: false,
        message: "Password lama salah.",
      });
    }

    const hashedPassword = await bcrypt.hash(new_password, 10);

    await pool.query(
      `UPDATE users
       SET password = $1, updated_at = NOW()
       WHERE id = $2`,
      [hashedPassword, req.user.id],
    );

    return res.json({
      success: true,
      message: "Password berhasil diubah.",
    });
  } catch (err) {
    console.error("CHANGE PASSWORD ERROR:", err);

    return res.status(500).json({
      success: false,
      message: "Gagal mengubah password.",
    });
  }
};

exports.getHRGALeader = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
        id,
        nik,
        name,
        email,
        department,
        position,
        job_level,
        company_email,
        photo,
        status
       FROM users
       WHERE id = 41
         AND department = 'HRGA'
         AND job_level = 'Supervisor'
       LIMIT 1`,
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Data leader HRGA tidak ditemukan.",
      });
    }

    const leader = result.rows[0];

    return res.json({
      success: true,
      data: {
        ...leader,
        photoUrl: leader.photo ? await getPrivateFileUrl(leader.photo) : null,
      },
    });
  } catch (err) {
    console.error("GET HRGA LEADER ERROR:", err);

    return res.status(500).json({
      success: false,
      message: "Gagal mengambil data profil.",
    });
  }
};

exports.updateProfile = async (req, res) => {
  try {
    const {
      name,
      personal_email,
      phone,
      address,
      place_of_birth,
      date_of_birth,
      gender,
    } = req.body;

    const cleanName = name?.trim();

    if (!cleanName) {
      return res.status(400).json({
        success: false,
        message: "Nama wajib diisi",
      });
    }

    const cleanEmail = personal_email?.trim() || null;
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (cleanEmail && !emailRegex.test(cleanEmail)) {
      return res.status(400).json({
        success: false,
        message: "Format email pribadi tidak valid",
      });
    }

    const allowedGender = ["Laki-laki", "Perempuan"];

    if (gender && !allowedGender.includes(gender)) {
      return res.status(400).json({
        success: false,
        message: "Jenis kelamin tidak valid",
      });
    }

    const result = await pool.query(
      `UPDATE users
       SET
         name = $1,
         personal_email = $2,
         phone = $3,
         address = $4,
         place_of_birth = $5,
         date_of_birth = $6,
         gender = $7
       WHERE id = $8
       RETURNING
         id,
         nik,
         name,
         email,
         personal_email,
         phone,
         address,
         place_of_birth,
         date_of_birth,
         gender,
         department,
         position,
         photo,
         bank_name,
         bank_account_number`,
      [
        cleanName,
        cleanEmail,
        phone?.trim() || null,
        address?.trim() || null,
        place_of_birth?.trim() || null,
        date_of_birth || null,
        gender || null,
        req.user.id,
      ],
    );

    if (!result.rows.length) {
      return res.status(404).json({
        success: false,
        message: "Data pengguna tidak ditemukan",
      });
    }

    return res.json({
      success: true,
      message: "Profil berhasil diperbarui",
      user: result.rows[0],
    });
  } catch (err) {
    console.error("UPDATE PROFILE ERROR:", err);

    return res.status(500).json({
      success: false,
      message: "Gagal memperbarui profil",
      error: process.env.NODE_ENV === "development" ? err.message : undefined,
    });
  }
};

exports.getCompanies = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT id, name
      FROM companies
      WHERE status = TRUE
      ORDER BY id ASC
    `);

    return res.json({
      success: true,
      data: result.rows,
    });
  } catch (err) {
    console.error("GET COMPANIES ERROR:", err);

    return res.status(500).json({
      success: false,
      message: "Gagal mengambil data perusahaan",
    });
  }
};
