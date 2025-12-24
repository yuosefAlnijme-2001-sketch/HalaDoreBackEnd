
const express = require("express");
const router = express.Router();
const { 
  addProduction, 
  getProductions, 
  getDailyWasteTotal,
  getDailyProductionInventory,
  checkMaterialsAvailability
} = require("../controllers/productionController");

router.post("/", addProduction);
router.get("/", getProductions);
router.get("/daily-waste", getDailyWasteTotal);
router.get("/daily-inventory", getDailyProductionInventory);
router.post("/check-materials", checkMaterialsAvailability);

module.exports = router;