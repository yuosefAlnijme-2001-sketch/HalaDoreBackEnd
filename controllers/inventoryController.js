const Inventory = require("../models/Inventory");

// جلب كل المواد
exports.getInventory = async (req, res) => {
  try {
    const items = await Inventory.find();
    res.json(items);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// إضافة مادة
exports.addInventory = async (req, res) => {
  try {
    const { name, unit, quantity, price } = req.body;
    const item = await Inventory.create({ name, unit, quantity, price });
    res.status(201).json(item);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// تعديل مادة
exports.updateInventory = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, unit, quantity, price } = req.body;
    const item = await Inventory.findByIdAndUpdate(
      id,
      { name, unit, quantity, price },
      { new: true }
    );
    if (!item) return res.status(404).json({ message: "العنصر غير موجود" });
    res.json(item);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// حذف مادة
exports.deleteInventory = async (req, res) => {
  try {
    const { id } = req.params;
    const item = await Inventory.findByIdAndDelete(id);
    if (!item) return res.status(404).json({ message: "العنصر غير موجود" });
    res.json({ message: "تم حذف المادة" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
