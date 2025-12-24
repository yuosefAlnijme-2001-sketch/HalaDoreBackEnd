const BranchInventory = require("../models/BranchInventory");
const Order = require("../models/Order");
const Inventory = require("../models/Inventory");
const BranchConsumption = require("../models/BranchConsumption");
const mongoose = require("mongoose");
const cron = require('node-cron');

// ==================================================
// 🔥 جدولة حذف سجلات الاستهلاك اليومي كل يوم في منتصف الليل
// ==================================================

// مهمة مجدولة لحذف سجلات الاستهلاك اليومي كل يوم في الساعة 00:00
cron.schedule('0 0 * * *', async () => {
  try {
    console.log('🔄 بدء عملية حذف سجلات الاستهلاك اليومي التلقائية...');
    
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    yesterday.setHours(0, 0, 0, 0);
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const result = await BranchConsumption.deleteMany({
      date: {
        $gte: yesterday,
        $lt: today
      }
    });
    
    console.log(`✅ تم حذف ${result.deletedCount} سجل استهلاك ليوم ${yesterday.toLocaleDateString('ar-SA')}`);
    
  } catch (error) {
    console.error('❌ خطأ في الحذف التلقائي لسجلات الاستهلاك:', error.message);
  }
});

// ==================================================
// 📊 دوال المخزون الفرعي
// ==================================================

// جلب المخزون الفرعي مع تفاصيل كاملة
exports.getBranchInventory = async (req, res) => {
  try {
    const { branch } = req.query;
    if (!branch) {
      return res.status(400).json({ error: "اسم الفرع مطلوب" });
    }

    const inventory = await BranchInventory.find({ branch }).sort({ updatedAt: -1 });
    
    // إذا كانت البيانات غير مكتملة، نصلحها تلقائياً
    for (let item of inventory) {
      if (typeof item.item === 'string' || !item.item.name) {
        await fixSingleItemData(item);
      }
    }
    
    res.json(inventory);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// جلب إحصائيات مخزون الفرع
exports.getBranchInventoryStats = async (req, res) => {
  try {
    const { branch } = req.query;
    if (!branch) {
      return res.status(400).json({ error: "اسم الفرع مطلوب" });
    }

    const stats = await BranchInventory.aggregate([
      { $match: { branch } },
      {
        $group: {
          _id: null,
          totalItems: { $sum: 1 },
          totalQuantity: { $sum: "$quantity" },
          totalValue: { $sum: "$totalValue" },
          avgUnitPrice: { $avg: "$item.price" }
        }
      }
    ]);

    const result = stats[0] || { 
      totalItems: 0, 
      totalQuantity: 0, 
      totalValue: 0, 
      avgUnitPrice: 0 
    };
    
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// تحديث كمية عنصر في المخزون الفرعي
exports.updateInventoryItem = async (req, res) => {
  try {
    const { id } = req.params;
    const { quantity } = req.body;
    
    const item = await BranchInventory.findById(id);
    if (!item) {
      return res.status(404).json({ error: "العنصر غير موجود" });
    }

    item.quantity = quantity;
    item.totalValue = quantity * (item.item.price || 0);
    item.updatedAt = new Date();
    
    await item.save();
    res.json(item);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// حذف عنصر من المخزون الفرعي
exports.deleteInventoryItem = async (req, res) => {
  try {
    const { id } = req.params;
    const item = await BranchInventory.findById(id);
    
    if (!item) {
      return res.status(404).json({ error: "العنصر غير موجود" });
    }

    await BranchInventory.findByIdAndDelete(id);
    res.json({ message: "تم حذف العنصر بنجاح" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// 🔧 إصلاح بيانات المواد في المخزون الفرعي
exports.fixItemsData = async (req, res) => {
  try {
    const { branch } = req.body;
    console.log(`🔄 بدء إصلاح بيانات مخزون فرع: ${branch}`);
    
    const branchItems = await BranchInventory.find({ branch });
    console.log(`📊 عدد العناصر المطلوب إصلاحها: ${branchItems.length}`);
    
    let fixedCount = 0;
    for (let item of branchItems) {
      const fixed = await fixSingleItemData(item);
      if (fixed) fixedCount++;
    }
    
    res.json({ 
      message: `تم إصلاح ${fixedCount} عنصر في مخزون فرع ${branch}`, 
      fixedCount, 
      totalItems: branchItems.length 
    });
  } catch (err) {
    console.error('❌ خطأ في إصلاح البيانات:', err);
    res.status(500).json({ error: err.message });
  }
};

// 📋 جلب الطلبات المسلمة للفرع
exports.getDeliveredOrders = async (req, res) => {
  try {
    const { branch } = req.query;
    if (!branch) {
      return res.status(400).json({ error: "اسم الفرع مطلوب" });
    }

    // جلب الطلبات المسلمة للفرع مع تفاصيل كاملة
    const deliveredOrders = await Order.find({ 
      branch: branch, 
      status: "delivered" 
    })
    .sort({ updatedAt: -1 })
    .select('_id item quantity approvedQuantity totalPrice status updatedAt tracking priority createdAt consumedQuantity remainingQuantity');
    
    console.log(`📦 عدد الطلبات المسلمة لفرع ${branch}: ${deliveredOrders.length}`);
    res.json(deliveredOrders);
  } catch (err) {
    console.error('❌ خطأ في جلب الطلبات المسلمة:', err);
    res.status(500).json({ error: err.message });
  }
};

// تحديث طلب مسلم
exports.updateDeliveredOrder = async (req, res) => {
  try {
    const { id } = req.params;
    const { quantity, totalPrice, item } = req.body;

    const order = await Order.findById(id);
    if (!order) {
      return res.status(404).json({ error: "الطلب غير موجود" });
    }

    // تحديث البيانات
    if (quantity !== undefined) {
      order.quantity = quantity;
      order.approvedQuantity = quantity;
    }
    
    if (totalPrice !== undefined) {
      order.totalPrice = totalPrice;
    }
    
    if (item !== undefined) {
      order.item = { ...order.item, ...item };
    }

    await order.save();
    res.json(order);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// حذف طلب مسلم
exports.deleteDeliveredOrder = async (req, res) => {
  try {
    const { id } = req.params;
    const order = await Order.findById(id);
    
    if (!order) {
      return res.status(404).json({ error: "الطلب غير موجود" });
    }

    await Order.findByIdAndDelete(id);
    res.json({ message: "تم حذف الطلب بنجاح" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ==================================================
// 🔥 دوال استهلاك الفروع الفرعية
// ==================================================

// إضافة استهلاك للفرع الفرعي
exports.addBranchConsumption = async (req, res) => {
  try {
    const { branch, orderId, quantity, purpose } = req.body;

    if (!branch || !orderId || !quantity) {
      return res.status(400).json({ error: "جميع الحقول مطلوبة" });
    }

    // جلب الطلب الأصلي
    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({ error: "الطلب غير موجود" });
    }

    // التحقق من أن الطلب مسلم للفرع الصحيح
    if (order.branch !== branch) {
      return res.status(400).json({ error: "الطلب لا ينتمي لهذا الفرع" });
    }

    // التحقق من توفر الكمية في الطلب الأصلي
    const availableQuantity = order.approvedQuantity || order.quantity;
    const remainingQuantity = availableQuantity - (order.consumedQuantity || 0);
    
    if (remainingQuantity < quantity) {
      return res.status(400).json({ 
        error: `الكمية غير متوفرة في الطلب. المتبقي: ${remainingQuantity}` 
      });
    }

    // حساب التكلفة (نسبة من سعر الطلب الأصلي)
    const unitPrice = order.totalPrice / availableQuantity;
    const totalCost = quantity * unitPrice;

    // إنشاء سجل الاستهلاك
    const consumption = new BranchConsumption({
      branch,
      orderId,
      itemId: order.item._id,
      itemName: order.item.name,
      itemUnit: order.item.unit,
      quantity,
      unitPrice,
      totalCost,
      purpose: purpose || "الإنتاج",
      date: new Date() // إضافة التاريخ الحالي
    });

    await consumption.save();

    // تحديث الطلب الأصلي فقط - زيادة الكمية المستهلكة
    order.consumedQuantity = (order.consumedQuantity || 0) + quantity;
    order.remainingQuantity = availableQuantity - order.consumedQuantity;
    await order.save();

    res.status(201).json({
      consumption,
      updatedOrder: order
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// حذف استهلاك الفرع الفرعي
exports.deleteBranchConsumption = async (req, res) => {
  try {
    const { id } = req.params;

    const consumption = await BranchConsumption.findById(id);
    if (!consumption) {
      return res.status(404).json({ error: "سجل الاستهلاك غير موجود" });
    }

    // استعادة الكمية للطلب الأصلي فقط
    const order = await Order.findById(consumption.orderId);
    if (order) {
      order.consumedQuantity = Math.max(0, (order.consumedQuantity || 0) - consumption.quantity);
      order.remainingQuantity = (order.approvedQuantity || order.quantity) - order.consumedQuantity;
      await order.save();
    }

    await BranchConsumption.findByIdAndDelete(id);
    
    res.json({ 
      message: "تم حذف سجل الاستهلاك بنجاح",
      consumptionId: id,
      updatedOrder: order
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// جلب استهلاك الفرع الفرعي
exports.getBranchConsumption = async (req, res) => {
  try {
    const { branch } = req.query;
    if (!branch) {
      return res.status(400).json({ error: "اسم الفرع مطلوب" });
    }

    const consumptions = await BranchConsumption.find({ branch })
      .sort({ date: -1 });

    res.json(consumptions);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// جلب الإجمالي اليومي لاستهلاك الفرع
exports.getBranchDailyTotal = async (req, res) => {
  try {
    const { branch } = req.query;
    if (!branch) {
      return res.status(400).json({ error: "اسم الفرع مطلوب" });
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const dailyTotal = await BranchConsumption.aggregate([
      {
        $match: {
          branch: branch,
          date: { $gte: today, $lt: tomorrow }
        }
      },
      {
        $group: {
          _id: null,
          total: { $sum: "$totalCost" },
          count: { $sum: 1 }
        }
      }
    ]);

    const result = dailyTotal[0] || { total: 0, count: 0 };
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ==================================================
// 🗑️ دوال إضافية لإدارة سجلات الاستهلاك
// ==================================================

// حذف جميع سجلات الاستهلاك ليوم معين (يدوي)
exports.deleteDailyConsumptions = async (req, res) => {
  try {
    const { date, branch } = req.body;
    
    if (!date) {
      return res.status(400).json({ error: "التاريخ مطلوب" });
    }

    const targetDate = new Date(date);
    targetDate.setHours(0, 0, 0, 0);
    
    const nextDay = new Date(targetDate);
    nextDay.setDate(nextDay.getDate() + 1);

    const filter = {
      date: {
        $gte: targetDate,
        $lt: nextDay
      }
    };

    // إذا تم تحديد فرع معين
    if (branch) {
      filter.branch = branch;
    }

    const result = await BranchConsumption.deleteMany(filter);
    
    res.json({
      message: `تم حذف ${result.deletedCount} سجل استهلاك لليوم ${targetDate.toLocaleDateString('ar-SA')}${branch ? ` للفرع ${branch}` : ''}`,
      deletedCount: result.deletedCount,
      date: targetDate,
      branch: branch || 'جميع الفروع'
    });
    
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// جلب إحصائيات سجلات الاستهلاك
exports.getConsumptionStats = async (req, res) => {
  try {
    const { branch, days = 30 } = req.query;
    
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - parseInt(days));
    startDate.setHours(0, 0, 0, 0);

    const matchStage = {
      date: { $gte: startDate }
    };

    if (branch) {
      matchStage.branch = branch;
    }

    const stats = await BranchConsumption.aggregate([
      { $match: matchStage },
      {
        $group: {
          _id: null,
          totalRecords: { $sum: 1 },
          totalQuantity: { $sum: "$quantity" },
          totalCost: { $sum: "$totalCost" },
          avgDailyCost: { $avg: "$totalCost" }
        }
      }
    ]);

    const result = stats[0] || { 
      totalRecords: 0, 
      totalQuantity: 0, 
      totalCost: 0, 
      avgDailyCost: 0 
    };
    
    res.json({
      ...result,
      period: `${days} يوم`,
      branch: branch || 'جميع الفروع'
    });
    
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ==================================================
// 🔧 دوال مساعدة
// ==================================================

// دالة مساعدة لإصلاح عنصر واحد
const fixSingleItemData = async (branchItem) => {
  try {
    // إذا كان item مجرد ObjectId أو بدون name
    if (typeof branchItem.item === 'string' || !branchItem.item.name) {
      const itemId = typeof branchItem.item === 'string' ? branchItem.item : branchItem.item._id;
      
      // جلب بيانات المادة الكاملة
      const itemDetails = await Inventory.findById(itemId);
      if (itemDetails) {
        // تحديث بيانات العنصر
        branchItem.item = {
          _id: itemDetails._id,
          name: itemDetails.name,
          unit: itemDetails.unit,
          price: itemDetails.price
        };
        
        // إعادة حساب القيمة الإجمالية إذا كانت مفقودة
        if (!branchItem.totalValue || branchItem.totalValue === 0) {
          branchItem.totalValue = branchItem.quantity * itemDetails.price;
        }
        
        if (!branchItem.lastReceived) {
          branchItem.lastReceived = new Date();
        }
        
        await branchItem.save();
        console.log(`✅ تم إصلاح: ${itemDetails.name}`);
        return true;
      }
    }
    return false;
  } catch (error) {
    console.error(`❌ خطأ في إصلاح العنصر ${branchItem._id}:`, error.message);
    return false;
  }
};

// دالة لاختبار الجدولة (للتطوير فقط)
exports.testScheduler = async (req, res) => {
  try {
    console.log('🧪 بدء اختبار الجدولة...');
    
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    yesterday.setHours(0, 0, 0, 0);
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const result = await BranchConsumption.deleteMany({
      date: {
        $gte: yesterday,
        $lt: today
      }
    });
    
    res.json({
      message: `اختبار الجدولة: تم حذف ${result.deletedCount} سجل استهلاك ليوم ${yesterday.toLocaleDateString('ar-SA')}`,
      deletedCount: result.deletedCount,
      testDate: yesterday
    });
    
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};