const RawMaterial = require("../models/RawMaterial");

// جلب كل المواد
exports.getRawMaterials = async (req, res) => {
  try {
    const materials = await RawMaterial.find();
    res.json(materials);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// إضافة مادة جديدة
exports.addRawMaterial = async (req, res) => {
  try {
    const { name, code, quantity, price } = req.body;

    const existing = await RawMaterial.findOne({ code });
    if (existing) {
      return res.status(400).json({ message: "الكود مستخدم من قبل" });
    }

    const material = await RawMaterial.create({ name, code, quantity, price });
    res.status(201).json(material);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// تعديل مادة
exports.updateRawMaterial = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, code, quantity, price } = req.body;

    const material = await RawMaterial.findByIdAndUpdate(
      id,
      { name, code, quantity, price },
      { new: true }
    );

    if (!material) return res.status(404).json({ message: "المادة غير موجودة" });

    res.json(material);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// حذف مادة
exports.deleteRawMaterial = async (req, res) => {
  try {
    const { id } = req.params;
    const material = await RawMaterial.findByIdAndDelete(id);

    if (!material) return res.status(404).json({ message: "المادة غير موجودة" });

    res.json({ message: "تم حذف المادة" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
