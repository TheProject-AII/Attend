const express = require("express");
const router = express.Router();

const auth = require("../middleware/authMiddleware");
const directoryController = require("../controllers/directoryController");

router.get("/", auth, directoryController.getDirectory);

module.exports = router;
