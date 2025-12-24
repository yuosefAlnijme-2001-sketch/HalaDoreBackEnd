const express =require( "express");
const { getBranchDashboardStats } = require("../controllers/branchDashboardController.js");

const router = express.Router();

router.get("/", getBranchDashboardStats);

module.exports = router;
