const express = require("express");
const router = express.Router();

const authController = require("../controllers/authController");
const authMiddleware = require("../middleware/authMiddleware");
const adminMiddleware = require("../middleware/adminMiddleware");

const { uploadEmployee } = require("../middleware/uploadMiddleware");

router.post("/login", authController.login);
router.post("/activity", authMiddleware, authController.recordActivity);
router.post("/forgot-password", authController.forgotPassword);
router.post("/reset-password", authController.resetPassword);
router.get("/departments", adminMiddleware, authController.getDepartments);
router.put("/profile", authMiddleware, authController.updateProfile);
router.post(
  "/change-password",
  authMiddleware,
  adminMiddleware,
  authController.changePassword,
);
router.get("/me", authMiddleware, authController.me);
router.get("/positions", authMiddleware, authController.getPositions);
router.get(
  "/hrga-leader",
  authMiddleware,
  adminMiddleware,
  authController.getHRGALeader,
);
router.post("/logout", authMiddleware, authController.logout);
router.post(
  "/employees",
  authMiddleware,
  adminMiddleware,
  uploadEmployee.fields([
    { name: "photo", maxCount: 1 },
    { name: "ktp", maxCount: 1 },
    { name: "npwp", maxCount: 1 },
    { name: "bpjs_kesehatan", maxCount: 1 },
    { name: "bpjs_tk", maxCount: 1 },
    { name: "kk", maxCount: 1 },
  ]),
  authController.createEmployee,
);

router.get(
  "/employees",
  authMiddleware,
  adminMiddleware,
  authController.getEmployees,
);

router.get("/roles", authMiddleware, adminMiddleware, authController.getRoles);

router.put(
  "/employees/:id",
  authMiddleware,
  adminMiddleware,
  uploadEmployee.fields([
    { name: "photo", maxCount: 1 },
    { name: "ktp", maxCount: 1 },
    { name: "npwp", maxCount: 1 },
    { name: "bpjs_kesehatan", maxCount: 1 },
    { name: "bpjs_tk", maxCount: 1 },
    { name: "kk", maxCount: 1 },
  ]),
  authController.updateEmployee,
);

router.patch(
  "/employees/:id/deactivate",
  authMiddleware,
  adminMiddleware,
  authController.deactivateEmployee,
);

router.patch(
  "/employees/:id/activate",
  authMiddleware,
  adminMiddleware,
  authController.activateEmployee,
);

router.get(
  "/face-enrollment-status",
  authMiddleware,
  authController.getFaceEnrollmentStatus,
);
router.put(
  "/employees/:nip/job-descriptions/:id",
  authMiddleware,
  adminMiddleware,
  authController.updateEmployeeJobDescription,
);
router.get(
  "/employees/:nip/job-descriptions",
  authMiddleware,
  adminMiddleware,
  authController.getEmployeeJobDescriptions,
);

router.post(
  "/employees/:nip/job-descriptions",
  authMiddleware,
  adminMiddleware,
  authController.createEmployeeJobDescription,
);
router.get(
  "/companies",
  authMiddleware,
  adminMiddleware,
  authController.getCompanies,
);
module.exports = router;
