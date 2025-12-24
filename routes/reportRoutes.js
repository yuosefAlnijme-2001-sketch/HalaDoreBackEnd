const express = require("express");
const { generateReport } = require("../controllers/reportController.js");

const router = express.Router();

router.post("/", generateReport);

module.exports = router;
