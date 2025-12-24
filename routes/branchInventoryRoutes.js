const express = require('express');
const router = express.Router();
const branchController = require('../controllers/branchInventoryController');

// المخزون الفرعي
router.get('/inventory', branchController.getBranchInventory);
router.get('/inventory/stats', branchController.getBranchInventoryStats);
router.patch('/inventory/:id', branchController.updateInventoryItem);
router.delete('/inventory/:id', branchController.deleteInventoryItem);
router.post('/inventory/fix-items', branchController.fixItemsData);

// الطلبات المسلمة
router.get('/delivered-orders', branchController.getDeliveredOrders);
router.patch('/delivered-orders/:id', branchController.updateDeliveredOrder);
router.delete('/delivered-orders/:id', branchController.deleteDeliveredOrder);

// 🔥 استهلاك الفروع الفرعية
router.get('/consumption', branchController.getBranchConsumption);
router.get('/consumption/daily-total', branchController.getBranchDailyTotal);
router.post('/consumption', branchController.addBranchConsumption);
router.delete('/consumption/:id', branchController.deleteBranchConsumption);

module.exports = router;