const express = require("express");
const router = express.Router();
const {
  createOrder,
  getAllOrders,
  getBranchOrders,
  updateOrderStatus,
  getOrdersStats,
  fixDeliveredOrders
} = require("../controllers/orderController");

router.post("/", createOrder);
router.get("/", getAllOrders);
router.get("/branch/:branch", getBranchOrders);
router.patch("/:id/status", updateOrderStatus);
router.get("/stats", getOrdersStats);
router.post("/fix-delivered", fixDeliveredOrders);

module.exports = router;