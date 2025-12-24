const express = require("express");
const router = express.Router();
const {
  getConsumptions,
  addConsumption,
  getDailyTotal,
  deleteConsumption, // ✅
} = require("../controllers/consumptionController");

router.get("/", getConsumptions);
router.post("/", addConsumption);
router.get("/daily-total", getDailyTotal);
router.delete("/:id", deleteConsumption); // ✅
// router.get('/test-current', consumptionController.getCurrentConsumptions);
module.exports = router;
