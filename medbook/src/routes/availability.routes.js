const express = require("express");
const availabilityService = require("../services/availabilityService");
const { demoAuth } = require("../middleware/demoAuth");
const { requireRole } = require("../middleware/requireRole");

const router = express.Router();

// Quyền "lịch của ai" kiểm ở availabilityService; ở đây chỉ chặn bệnh nhân.
router.use(demoAuth, requireRole("doctor", "staff"));

router.get("/", async (req, res, next) => {
  try {
    const { doctorId, from, to } = req.query;
    res.json({ data: await availabilityService.getOverview({ user: req.user, doctorId, from, to }) });
  } catch (error) {
    next(error);
  }
});

router.post("/shifts", async (req, res, next) => {
  try {
    res.status(201).json({ data: await availabilityService.saveShift({ user: req.user, input: req.body }) });
  } catch (error) {
    next(error);
  }
});

router.put("/shifts/:id", async (req, res, next) => {
  try {
    const shift = await availabilityService.saveShift({
      user: req.user,
      shiftId: req.params.id,
      input: req.body,
    });
    res.json({ data: shift });
  } catch (error) {
    next(error);
  }
});

router.delete("/shifts/:id", async (req, res, next) => {
  try {
    const removed = await availabilityService.deleteShift({
      user: req.user,
      shiftId: req.params.id,
      doctorId: req.query.doctorId,
    });
    res.json({ data: removed });
  } catch (error) {
    next(error);
  }
});

router.post("/slots", async (req, res, next) => {
  try {
    res.json({ data: await availabilityService.openSlots({ user: req.user, input: req.body }) });
  } catch (error) {
    next(error);
  }
});

router.post("/time-off", async (req, res, next) => {
  try {
    res.status(201).json({ data: await availabilityService.declareTimeOff({ user: req.user, input: req.body }) });
  } catch (error) {
    next(error);
  }
});

router.post("/time-off/:id/cancel", async (req, res, next) => {
  try {
    const cancelled = await availabilityService.cancelTimeOff({
      user: req.user,
      timeOffId: req.params.id,
      doctorId: req.body.doctorId,
    });
    res.json({ data: cancelled });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
