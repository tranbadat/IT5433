const express = require("express");
const { demoAuth } = require("../middleware/demoAuth");
const { requireRole } = require("../middleware/requireRole");

const router = express.Router();

// Quyền "lịch của ai" kiểm ở availabilityService; ở đây chỉ chặn bệnh nhân.
router.use(demoAuth, requireRole("doctor", "staff"));

module.exports = router;
