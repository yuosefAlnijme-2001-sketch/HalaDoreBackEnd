import Inventory from "../models/Inventory.js";
import Recipe from "../models/Recipe.js";
import Consumption from "../models/Consumption.js";
import Production from "../models/Production.js";

export const getDashboardStats = async (req, res) => {
  try {
    // 📦 إجمالي المواد
    const totalMaterials = await Inventory.countDocuments();

    // 💰 التكلفة اليومية (نجمع استهلاك اليوم)
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const dailyConsumption = await Consumption.aggregate([
      {
        $match: {
          createdAt: { $gte: today, $lt: tomorrow },
        },
      },
      {
        $group: {
          _id: null,
          totalCost: { $sum: "$totalCost" },
        },
      },
    ]);

    const dailyCost = dailyConsumption.length > 0 ? dailyConsumption[0].totalCost : 0;

    // 📋 الوصفات المحفوظة
    const savedRecipes = await Recipe.countDocuments();

    // 🏭 الإنتاج اليومي (عدد المنتجات المنتجة اليوم)
    const dailyProduction = await Production.countDocuments({
      createdAt: { $gte: today, $lt: tomorrow },
    });

    res.json({
      totalMaterials,
      dailyCost,
      savedRecipes,
      dailyProduction,
    });
  } catch (err) {
    console.error("❌ خطأ في جلب إحصائيات لوحة السيطرة:", err);
    res.status(500).json({ message: "خطأ في جلب البيانات" });
  }
};
