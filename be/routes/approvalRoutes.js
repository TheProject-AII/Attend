const express = require("express");
const router = express.Router();

const auth = require("../middleware/authMiddleware");
const approvalCountController = require("../controllers/approvalCountController");

router.get("/pending-counts", auth, approvalCountController.getPendingCounts);

module.exports = router;
