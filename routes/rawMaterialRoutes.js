const express = require("express");
const router = express.Router();
const {
  getRawMaterials,
  addRawMaterial,
  updateRawMaterial,
  deleteRawMaterial,
} = require("../controllers/rawMaterialController");

router.get("/", getRawMaterials);
router.post("/", addRawMaterial);
router.put("/:id", updateRawMaterial);
router.delete("/:id", deleteRawMaterial);

module.exports = router;
