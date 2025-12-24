const Product = require("../models/Product");

// جلب كل المنتجات
exports.getProducts = async (req, res) => {
  try {
    const products = await Product.find();
    res.json(products);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// إضافة منتج جديد
exports.addProduct = async (req, res) => {
  try {
    const { name, code, quantity, price } = req.body;

    const existing = await Product.findOne({ code });
    if (existing) {
      return res.status(400).json({ message: "الكود مستخدم من قبل" });
    }

    const product = await Product.create({ name, code, quantity, price });
    res.status(201).json(product);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// تعديل منتج
exports.updateProduct = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, code, quantity, price } = req.body;

    const product = await Product.findByIdAndUpdate(
      id,
      { name, code, quantity, price },
      { new: true }
    );

    if (!product) return res.status(404).json({ message: "المنتج غير موجود" });

    res.json(product);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// حذف منتج
exports.deleteProduct = async (req, res) => {
  try {
    const { id } = req.params;
    const product = await Product.findByIdAndDelete(id);

    if (!product) return res.status(404).json({ message: "المنتج غير موجود" });

    res.json({ message: "تم حذف المنتج" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
