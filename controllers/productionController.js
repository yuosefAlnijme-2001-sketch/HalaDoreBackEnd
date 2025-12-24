
const mongoose = require("mongoose");
const Production = require("../models/Production");
const Recipe = require("../models/Recipe");
const Inventory = require("../models/Inventory");

// ✅ دالة لحذف سجلات الإنتاج القديمة
const deleteOldProductions = async () => {
  try {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    
    const result = await Production.deleteMany({
      productionDate: { $lt: startOfToday }
    });

    if (result.deletedCount > 0) {
      console.log(`🗑️ [الإنتاج] تم حذف ${result.deletedCount} سجل إنتاج قديم`);
    }
    
    return result;
  } catch (err) {
    console.error("❌ خطأ في حذف سجلات الإنتاج القديمة:", err);
  }
};


// ✅ دالة لحذف مخزون الإنتاج القديم
const deleteOldProductionInventory = async () => {
  try {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    
    const result = await Inventory.deleteMany({
      fromDailyProduction: true,
      productionDate: { $lt: startOfToday }
    });

    if (result.deletedCount > 0) {
      console.log(`🗑️ [مخزون الإنتاج] تم حذف ${result.deletedCount} عنصر من مخزون الإنتاج القديم`);
    }
    
    return result;
  } catch (err) {
    console.error("❌ خطأ في حذف مخزون الإنتاج القديم:", err);
  }
};

// ✅ دالة للتحقق من توفر المواد
const checkMaterialsAvailability = async (recipe, session) => {
  const missingMaterials = [];
  
  for (const ing of recipe.ingredients) {
    const inv = await Inventory.findById(ing.item._id).session(session);
    if (!inv) {
      missingMaterials.push({
        item: ing.itemName,
        required: ing.quantity,
        available: 0,
        status: "غير موجود"
      });
    } else if (inv.quantity < ing.quantity) {
      missingMaterials.push({
        item: ing.itemName,
        required: ing.quantity,
        available: inv.quantity,
        status: "غير كافي"
      });
    }
  }
  
  return missingMaterials;
};
// حساب الهدر والكفاءة بشكل صحيح
const calculateWastes = (ingredients, expected, actual) => {
  const wastes = [];
  let totalWasteValue = 0;

  for (const ing of ingredients) {
    const consumedQty = Number(ing.quantity);
    const usedQty = expected > 0 ? (actual / expected) * consumedQty : 0;

    // الهدر = فرق بين الكمية المخططه والمستخدمة (أبداً لا يصبح سالب)
    const wastedQty = Math.max(consumedQty - usedQty, 0);
    const wasteValue = wastedQty * (ing.itemPrice || 0);
    const wastePercent = consumedQty > 0 ? (wastedQty / consumedQty) * 100 : 0;

    totalWasteValue += wasteValue;

    wastes.push({
      item: ing.item,
      itemName: ing.itemName,
      consumedQty,
      usedQty,
      wastedQty,
      wasteValue,
      wastePercent,
    });
  }

  return { wastes, totalWasteValue };
};


// إضافة إنتاج جديد (خصم من المخزون + هدر صحيح)
exports.addProduction = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const { recipeId, actualQuantity } = req.body;

    console.log(`🔄 [الإنتاج] بدء إضافة إنتاج جديد: ${recipeId}, ${actualQuantity}`);

    await deleteOldProductions();
    await deleteOldProductionInventory();

    if (!recipeId || !actualQuantity) {
      await session.abortTransaction();
      return res.status(400).json({ message: "بيانات ناقصة" });
    }

    const recipe = await Recipe.findById(recipeId)
      .populate("ingredients.item")
      .session(session);

    if (!recipe) {
      await session.abortTransaction();
      return res.status(404).json({ message: "الوصفة غير موجودة" });
    }

    // التحقق من توفر المواد
    const missingMaterials = await checkMaterialsAvailability(recipe, session);
    if (missingMaterials.length > 0) {
      await session.abortTransaction();
      return res.status(400).json({
        message: "المواد غير كافية للإنتاج",
        missingMaterials
      });
    }

    const expected = Number(recipe.productionQuantity);
    const actual = Number(actualQuantity);

    // ✅ الهدر والكفاءة
    const { wastes, totalWasteValue } = calculateWastes(recipe.ingredients, expected, actual);
    const efficiency = expected > 0 ? (actual / expected) * 100 : 0;
    const overProductionPercent = actual > expected ? ((actual - expected) / expected) * 100 : 0;

    // خصم المواد من المخزون
    for (const ing of recipe.ingredients) {
      const inv = await Inventory.findById(ing.item._id).session(session);
      inv.quantity -= Number(ing.quantity);
      await inv.save({ session });
    }

    // إضافة المنتج النهائي للمخزون
    const productName = recipe.name;
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let finishedProduct = await Inventory.findOne({
      name: productName,
      fromDailyProduction: true,
      productionDate: { $gte: today }
    }).session(session);

    if (finishedProduct) {
      finishedProduct.quantity += actual;
    } else {
      finishedProduct = await Inventory.create([{
        name: productName,
        quantity: actual,
        unit: recipe.productionUnit,
        price: recipe.totalCost / (recipe.productionQuantity || 1),
        type: "منتج_نهائي",
        isFinishedProduct: true,
        fromDailyProduction: true,
        productionDate: today
      }], { session });
      finishedProduct = finishedProduct[0];
    }

    await finishedProduct.save({ session });

    // إضافة سجل الإنتاج
    const newProd = await Production.create([{
      recipe: recipe._id,
      expectedQuantity: expected,
      actualQuantity: actual,
      efficiency,
      totalCost: recipe.totalCost,
      wastes,
      totalWasteValue,
      overProductionPercent,
      finalProduct: finishedProduct._id,
      productionDate: new Date()
    }], { session });

    await session.commitTransaction();

    const result = await Production.findById(newProd[0]._id)
      .populate("recipe")
      .populate("wastes.item")
      .populate("finalProduct");

    res.status(201).json({
      message: "✅ تم تسجيل الإنتاج وخصم المواد من المخزون وإضافة المنتج النهائي",
      production: result
    });

  } catch (err) {
    await session.abortTransaction();
    console.error('❌ خطأ في إضافة الإنتاج:', err);
    res.status(500).json({ message: err.message });
  } finally {
    session.endSession();
  }
};

// ✅ دالة للتحقق من توفر المواد (API منفصل)
exports.checkMaterialsAvailability = async (req, res) => {
  const session = await mongoose.startSession();
  try {
    const { recipeId, quantity } = req.body;

    if (!recipeId) {
      return res.status(400).json({ message: "معرف الوصفة مطلوب" });
    }

    const recipe = await Recipe.findById(recipeId)
      .populate("ingredients.item")
      .session(session);

    if (!recipe) {
      return res.status(404).json({ message: "الوصفة غير موجودة" });
    }

    const productionQuantity = quantity || recipe.productionQuantity;
    const missingMaterials = [];
    const availableMaterials = [];

    for (const ing of recipe.ingredients) {
      const inventoryItem = await Inventory.findById(ing.item._id).session(session);
      const requiredQty = Number(ing.quantity);
      
      if (!inventoryItem) {
        missingMaterials.push({
          item: ing.itemName,
          required: requiredQty,
          available: 0,
          status: "غير موجود",
          unit: ing.itemUnit
        });
      } else if (inventoryItem.quantity < requiredQty) {
        missingMaterials.push({
          item: ing.itemName,
          required: requiredQty,
          available: inventoryItem.quantity,
          status: "غير كافي",
          unit: ing.itemUnit
        });
      } else {
        availableMaterials.push({
          item: ing.itemName,
          required: requiredQty,
          available: inventoryItem.quantity,
          status: "متوفر",
          unit: ing.itemUnit
        });
      }
    }

    res.json({
      recipe: recipe.name,
      productionQuantity,
      available: missingMaterials.length === 0,
      availableMaterials,
      missingMaterials,
      canProduce: missingMaterials.length === 0
    });
  } catch (err) {
    console.error('❌ خطأ في التحقق من المواد:', err);
    res.status(500).json({ message: err.message });
  } finally {
    session.endSession();
  }
};

// جلب سجلات الإنتاج (اليوم فقط)
exports.getProductions = async (req, res) => {
  try {
    await deleteOldProductions();

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    
    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);

    const productions = await Production.find({
      productionDate: { $gte: startOfToday, $lte: endOfToday }
    })
    .populate({
      path: "recipe",
      select: "name productionQuantity productionUnit totalCost"
    })
    .populate({
      path: "wastes.item",
      select: "name unit price"
    })
    .populate({
      path: "finalProduct",
      select: "name quantity unit price"
    })
    .sort({ createdAt: -1 });
    
    console.log(`📊 [الإنتاج] عرض ${productions.length} سجل إنتاج لليوم`);
    res.json(productions);
  } catch (err) {
    console.error('❌ خطأ في جلب سجلات الإنتاج:', err);
    res.status(500).json({ message: err.message });
  }
};

// إجمالي الهدر اليومي
exports.getDailyWasteTotal = async (req, res) => {
  try {
    await deleteOldProductions();

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    
    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);

    const agg = await Production.aggregate([
      { 
        $match: { 
          productionDate: { $gte: startOfToday, $lte: endOfToday } 
        } 
      },
      { 
        $group: { 
          _id: null, 
          totalWaste: { $sum: "$totalWasteValue" } 
        } 
      },
    ]);

    const totalWaste = agg[0]?.totalWaste || 0;
    console.log(`💰 [الإنتاج] إجمالي الهدر اليومي: ${totalWaste} ر.س`);
    res.json({ totalWaste });
  } catch (err) {
    console.error('❌ خطأ في جلب الهدر اليومي:', err);
    res.status(500).json({ message: err.message });
  }
};

// مخزون الإنتاج اليومي
exports.getDailyProductionInventory = async (req, res) => {
  try {
    await deleteOldProductionInventory();

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    
    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);

    const dailyInventory = await Inventory.find({
      fromDailyProduction: true,
      productionDate: { $gte: startOfToday, $lte: endOfToday }
    }).sort({ name: 1 });

    console.log(`📦 [الإنتاج] عدد عناصر مخزون الإنتاج اليومي: ${dailyInventory.length}`);
    res.json(dailyInventory);
  } catch (err) {
    console.error('❌ خطأ في جلب مخزون الإنتاج اليومي:', err);
    res.status(500).json({ message: err.message });
  }
};


