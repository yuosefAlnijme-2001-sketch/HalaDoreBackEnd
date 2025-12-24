// routes/branchReportRoutes.js
const express = require("express");
const { getBranchReports } = require("../controllers/branchReportController.js");

const router = express.Router();

router.get("/", getBranchReports);

module.exports = router;