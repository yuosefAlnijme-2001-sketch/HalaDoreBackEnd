const express = require("express");
const router = express.Router();
const {
  getProducts,
  addProduct,
  updateProduct,
  deleteProduct,
} = require("../controllers/productController");

// جلب كل المنتجات
router.get("/", getProducts);

// إضافة منتج جديد
router.post("/", addProduct);

// تعديل منتج
router.put("/:id", updateProduct);

// حذف منتج
router.delete("/:id", deleteProduct);

module.exports = router;
