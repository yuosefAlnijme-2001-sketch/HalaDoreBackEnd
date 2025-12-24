// backend/controllers/consumptionController.js
const Consumption = require("../models/Consumption");
const Inventory = require("../models/Inventory");

// ✅ دالة لحذف السجلات الأقدم من بداية اليوم الحالي
const deleteOldConsumptions = async () => {
  try {
    // بداية اليوم الحالي (00:00:00)
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    
    const result = await Consumption.deleteMany({
      date: { $lt: startOfToday } // كل ما قبل اليوم
    });

    if (result.deletedCount > 0) {
      console.log(`🗑️ تم حذف ${result.deletedCount} سجل استهلاك (أقدم من ${startOfToday.toLocaleDateString()})`);
    }
    
    return result;
  } catch (err) {
    console.error("❌ خطأ في حذف السجلات القديمة:", err);
  }
};

// جلب استهلاك اليوم فقط
exports.getConsumptions = async (req, res) => {
  try {
    // ✅ أولاً: نحذف السجلات القديمة (أقدم من اليوم)
    await deleteOldConsumptions();

    // ✅ ثانياً: نجيب سجلات اليوم فقط
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    
    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);

    const consumptions = await Consumption.find({
      date: { $gte: startOfToday, $lte: endOfToday }
    }).populate("item").sort({ date: -1 });
    
    console.log(`📊 عرض ${consumptions.length} سجل استهلاك لليوم: ${startOfToday.toLocaleDateString()}`);
    
    res.json(consumptions);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// إضافة استهلاك لليوم الحالي فقط
exports.addConsumption = async (req, res) => {
  try {
    const { itemId, quantity, purpose } = req.body;

    console.log(`🔄 إضافة استهلاك جديد: ${itemId}, ${quantity}, ${purpose}`);

    // ✅ أولاً: نحذف السجلات القديمة (أقدم من اليوم)
    await deleteOldConsumptions();

    // صلاحية الحقول
    const allowedPurposes = ["الإنتاج", "عمليات النظافة", "عمليات البيع", "أخرى"];
    const selectedPurpose = allowedPurposes.includes(purpose) ? purpose : "أخرى";

    const item = await Inventory.findById(itemId);
    if (!item) return res.status(404).json({ message: "العنصر غير موجود" });

    if (item.quantity < quantity) {
      return res.status(400).json({ message: "الكمية غير متوفرة في المخزون" });
    }

    const totalCost = quantity * item.price;

    // خصم من الكمية
    item.quantity -= quantity;
    await item.save();

    const consumption = await Consumption.create({
      item: itemId,
      quantity,
      unit: item.unit,
      totalCost,
      purpose: selectedPurpose,
      date: new Date() // ⏰ الوقت الحالي
    });

    // نرجع مع الـ populated item
    const populated = await consumption.populate("item");

    const today = new Date().toLocaleDateString('ar-SA');
    console.log(`✅ تم إضافة سجل استهلاك جديد: ${populated._id}`);
    console.log(`🗓️ هذا السجل خاص بيوم: ${today}`);
    console.log(`⏰ سينحذف تلقائياً عند بداية اليوم الجديد`);

    res.status(201).json(populated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ✅ إجمالي استهلاك اليوم
exports.getDailyTotal = async (req, res) => {
  try {
    // ✅ أولاً: نحذف السجلات القديمة
    await deleteOldConsumptions();

    // ✅ نجيب مجموع اليوم فقط
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    
    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);

    const totalResult = await Consumption.aggregate([
      { 
        $match: { 
          date: { $gte: startOfToday, $lte: endOfToday } 
        } 
      },
      { 
        $group: { 
          _id: null, 
          total: { $sum: "$totalCost" } 
        } 
      },
    ]);

    const total = totalResult[0]?.total || 0;
    
    console.log(`💰 التكلفة الإجمالية لليوم: ${total} ر.س`);

    res.json({ total });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ✅ دالة للتست - تشوف السجلات الحالية
exports.getCurrentConsumptions = async (req, res) => {
  try {
    await deleteOldConsumptions(); // نحذف القديم أولاً
    
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    
    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);

    const consumptions = await Consumption.find({
      date: { $gte: startOfToday, $lte: endOfToday }
    }).populate("item").sort({ date: -1 });
    
    const result = consumptions.map(cons => ({
      id: cons._id,
      item: cons.item.name,
      quantity: cons.quantity,
      purpose: cons.purpose,
      date: cons.date,
      cost: cons.totalCost
    }));

    res.json({ 
      message: `سجلات استهلاك يوم ${startOfToday.toLocaleDateString('ar-SA')}`,
      total: consumptions.length,
      totalCost: consumptions.reduce((sum, cons) => sum + cons.totalCost, 0),
      consumptions: result 
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.deleteConsumption = async (req, res) => {
  try {
    const { id } = req.params;
    const consumption = await Consumption.findByIdAndDelete(id);

    if (!consumption) return res.status(404).json({ message: "السجل غير موجود" });

    res.json({ message: "تم حذف السجل" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};