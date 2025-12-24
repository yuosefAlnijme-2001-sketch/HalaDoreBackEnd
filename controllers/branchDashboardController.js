import Order from "../models/Order.js";
import BranchInventory from "../models/BranchInventory.js";
import Consumption from "../models/Consumption.js";

export const getBranchDashboardStats = async (req, res) => {
  try {
    const { branch } = req.query; // نحدد الفرع من الكويري

    // ✅ إجمالي المواد المخزنة في الفرع
    const totalItems = await BranchInventory.countDocuments({ branch });

    // ✅ التكلفة اليومية (إجمالي قيمة الاستهلاك اليوم)
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);

    const dailyConsumption = await Consumption.aggregate([
      {
        $match: {
          branch,
          createdAt: { $gte: today, $lt: tomorrow },
        },
      },
      {
        $group: {
          _id: null,
          totalCost: { $sum: "$cost" },
        },
      },
    ]);

    const dailyCost = dailyConsumption[0]?.totalCost || 0;

    // ✅ عدد الطلبات المرسلة
    const sentOrders = await Order.countDocuments({
      branch,
      status: "sent",
    });

    // ✅ عدد الطلبات المكتملة
    const completedOrders = await Order.countDocuments({
      branch,
      status: "delivered",
    });

    res.json({
      totalItems,
      dailyCost,
      sentOrders,
      completedOrders,
    });
  } catch (err) {
    console.error("❌ خطأ في إحضار إحصائيات لوحة الفرع:", err);
    res.status(500).json({ message: "خطأ في الخادم" });
  }
};
