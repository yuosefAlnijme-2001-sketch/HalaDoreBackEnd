// import Order from "../models/Order.js";
// import Inventory from "../models/Inventory.js";
// import Production from "../models/Production.js";
// import Consumption from "../models/Consumption.js";
// import BranchInventory from "../models/BranchInventory.js";

// export const generateReport = async (req, res) => {
//   try {
//     const { type, startDate, endDate, branch } = req.body;
//     let query = {};

//     if (startDate && endDate) {
//       query.createdAt = { $gte: new Date(startDate), $lte: new Date(endDate) };
//     }

//     let reportData = [];

//     switch (type) {
//       case "daily":
//         reportData = await Order.aggregate([
//           { $match: query },
//           { $group: { _id: { day: { $dayOfMonth: "$createdAt" } }, totalOrders: { $sum: 1 }, totalValue: { $sum: "$totalPrice" } } },
//         ]);
//         break;

//       case "weekly":
//         reportData = await Order.aggregate([
//           { $match: query },
//           { $group: { _id: { week: { $week: "$createdAt" } }, totalOrders: { $sum: 1 }, totalValue: { $sum: "$totalPrice" } } },
//         ]);
//         break;

//       case "monthly":
//         reportData = await Order.aggregate([
//           { $match: query },
//           { $group: { _id: { month: { $month: "$createdAt" } }, totalOrders: { $sum: 1 }, totalValue: { $sum: "$totalPrice" } } },
//         ]);
//         break;

//       case "inventory":
//         reportData = await Inventory.find().select("name unit quantity price updatedAt");
//         break;

//       case "production":
//         reportData = await Production.find(query).select("product quantity createdAt");
//         break;

//       case "consumption":
//         reportData = await Consumption.find(query).populate("item", "name unit").select("quantity createdAt");
//         break;


//       case "financial":
//         reportData = await Order.find(query).select("branch totalPrice status createdAt");
//         break;

//       case "branch-orders":
//         reportData = await Order.find({ ...query, branch }).populate("item", "name unit price");
//         break;

//       case "branch-inventory":
//         reportData = await BranchInventory.find({ branch }).populate("item", "name unit");
//         break;

//       case "branch-consumption":
//         reportData = await Consumption.find({ ...query, branch }).populate("item", "name unit");
//         break;

//       case "branch-performance":
//         // مثال بسيط: عدد الطلبات + الاستهلاك + الإنتاج
//         const totalOrders = await Order.countDocuments({ branch, ...query });
//         const totalConsumption = await Consumption.countDocuments({ branch, ...query });
//         const totalProduction = await Production.countDocuments({ branch, ...query });
//         reportData = [{ branch, totalOrders, totalConsumption, totalProduction }];
//         break;

//       default:
//         return res.status(400).json({ message: "❌ نوع التقرير غير مدعوم" });
//     }

//     res.json({ type, reportData });
//   } catch (err) {
//     console.error("❌ خطأ في إنشاء التقرير:", err);
//     res.status(500).json({ message: "حدث خطأ أثناء إنشاء التقرير" });
//   }
// };


// ==============================
import Order from "../models/Order.js";
import Inventory from "../models/Inventory.js";
import Production from "../models/Production.js";
import Consumption from "../models/Consumption.js";
import BranchInventory from "../models/BranchInventory.js";
import Recipe from "../models/Recipe.js";

export const generateReport = async (req, res) => {
  try {
    const { type, startDate, endDate, branch } = req.body;
    let query = {};

    // بناء query التاريخ
    if (startDate && endDate) {
      const start = new Date(startDate);
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      query.createdAt = { $gte: start, $lte: end };
    } else {
      // إذا ما في تاريخ، نستخدم آخر 30 يوم
      const defaultStart = new Date();
      defaultStart.setDate(defaultStart.getDate() - 30);
      query.createdAt = { $gte: defaultStart, $lte: new Date() };
    }

    let reportData = [];

    switch (type) {
      case "daily":
        reportData = await generateDailyReport(query);
        break;

      case "weekly":
        reportData = await generateWeeklyReport(query);
        break;

      case "monthly":
        reportData = await generateMonthlyReport(query);
        break;

      case "inventory":
        reportData = await generateInventoryReport(branch);
        break;

      case "production":
        reportData = await generateProductionReport(query, branch);
        break;

      case "consumption":
        reportData = await generateConsumptionReport(query, branch);
        break;

      case "waste":
        reportData = await generateWasteReport(query, branch);
        break;

      case "financial":
        reportData = await generateFinancialReport(query, branch);
        break;

      case "orders":
        reportData = await generateOrdersReport(query, branch);
        break;

      case "branch-inventory":
        reportData = await generateBranchInventoryReport(branch);
        break;

      case "branch-consumption":
        reportData = await generateBranchConsumptionReport(query, branch);
        break;

      case "branch-performance":
        reportData = await generateBranchPerformanceReport(query, branch);
        break;

      default:
        return res.status(400).json({ message: "❌ نوع التقرير غير مدعوم" });
    }

    res.json({ type, reportData });
  } catch (err) {
    console.error("❌ خطأ في إنشاء التقرير:", err);
    res.status(500).json({ message: "حدث خطأ أثناء إنشاء التقرير" });
  }
};

// 📊 التقرير اليومي
const generateDailyReport = async (query) => {
  const dailyData = await Order.aggregate([
    { $match: query },
    {
      $group: {
        _id: {
          year: { $year: "$createdAt" },
          month: { $month: "$createdAt" },
          day: { $dayOfMonth: "$createdAt" }
        },
        totalOrders: { $sum: 1 },
        totalRevenue: { $sum: "$totalPrice" },
        completedOrders: {
          $sum: { $cond: [{ $in: ["$status", ["delivered", "completed"]] }, 1, 0] }
        }
      }
    },
    {
      $project: {
        date: {
          $dateFromParts: {
            year: "$_id.year",
            month: "$_id.month",
            day: "$_id.day"
          }
        },
        totalOrders: 1,
        totalRevenue: 1,
        completedOrders: 1,
        completionRate: {
          $multiply: [
            { $divide: ["$completedOrders", "$totalOrders"] },
            100
          ]
        }
      }
    },
    { $sort: { date: -1 } }
  ]);

  return dailyData;
};

// 📅 التقرير الأسبوعي
const generateWeeklyReport = async (query) => {
  const weeklyData = await Order.aggregate([
    { $match: query },
    {
      $group: {
        _id: {
          year: { $year: "$createdAt" },
          week: { $week: "$createdAt" }
        },
        totalOrders: { $sum: 1 },
        totalRevenue: { $sum: "$totalPrice" },
        averageOrderValue: { $avg: "$totalPrice" }
      }
    },
    {
      $project: {
        week: "$_id.week",
        year: "$_id.year",
        totalOrders: 1,
        totalRevenue: 1,
        averageOrderValue: { $round: ["$averageOrderValue", 2] }
      }
    },
    { $sort: { year: -1, week: -1 } }
  ]);

  return weeklyData;
};

// 📆 التقرير الشهري
const generateMonthlyReport = async (query) => {
  const monthlyData = await Order.aggregate([
    { $match: query },
    {
      $group: {
        _id: {
          year: { $year: "$createdAt" },
          month: { $month: "$createdAt" }
        },
        totalOrders: { $sum: 1 },
        totalRevenue: { $sum: "$totalPrice" },
        uniqueCustomers: { $addToSet: "$customer" }
      }
    },
    {
      $project: {
        month: "$_id.month",
        year: "$_id.year",
        totalOrders: 1,
        totalRevenue: 1,
        uniqueCustomers: { $size: "$uniqueCustomers" },
        averageRevenue: { $round: [{ $divide: ["$totalRevenue", "$totalOrders"] }, 2] }
      }
    },
    { $sort: { year: -1, month: -1 } }
  ]);

  return monthlyData;
};

// 📦 تقرير المواد
const generateInventoryReport = async (branch) => {
  let inventoryQuery = {};
  if (branch) {
    inventoryQuery.branch = branch;
  }

  const inventoryData = await Inventory.find(inventoryQuery)
    .select("name unit quantity price minStock currentStock updatedAt")
    .sort({ quantity: 1 });

  return inventoryData.map(item => ({
    name: item.name,
    unit: item.unit,
    currentQuantity: item.currentStock || item.quantity,
    minQuantity: item.minStock || 0,
    price: item.price,
    status: item.currentStock === 0 ? "نفذ" : 
            item.currentStock <= item.minStock ? "منخفض" : "متوفر",
    lastUpdated: item.updatedAt
  }));
};

// // ⚙️ تقرير الإنتاج
// const generateProductionReport = async (query, branch) => {
//   let productionQuery = { ...query };
//   if (branch) {
//     productionQuery.branch = branch;
//   }

//   const productionData = await Production.find(productionQuery)
//     .populate("recipe", "name productionQuantity productionUnit")
//     .populate("wastes.item", "name unit")
//     .select("recipe actualQuantity expectedQuantity efficiency wastes createdAt")
//     .sort({ createdAt: -1 });

//   return productionData.map(prod => ({
//     recipeName: prod.recipe?.name || "غير معروف",
//     expected: prod.expectedQuantity,
//     actual: prod.actualQuantity,
//     efficiency: prod.efficiency ? `${prod.efficiency}%` : "0%",
//     unit: prod.recipe?.productionUnit || "قطعة",
//     waste: prod.wastes?.reduce((sum, waste) => sum + waste.quantity, 0) || 0,
//     date: prod.createdAt
//   }));
// };

// ⚙️ تقرير الإنتاج - الإصدار المصحح
const generateProductionReport = async (query, branch) => {
  try {
    console.log('🔍 Production Query:', { query, branch });
    
    let productionQuery = { ...query };
    if (branch) {
      productionQuery.branch = branch;
    }

    // تحقق من أن query التاريخ صحيح
    if (productionQuery.createdAt) {
      console.log('📅 Date range:', {
        start: productionQuery.createdAt.$gte,
        end: productionQuery.createdAt.$lte
      });
    }

    const productionData = await Production.find(productionQuery)
      .populate({
        path: "recipe",
        select: "name productionQuantity productionUnit",
        model: "Recipe"
      })
      .populate({
        path: "wastes.item", 
        select: "name unit",
        model: "Inventory"
      })
      .select("recipe actualQuantity expectedQuantity efficiency wastes createdAt")
      .sort({ createdAt: -1 })
      .lean();

    console.log(`✅ Found ${productionData.length} production records`);
    
    // تحقق من كل سجل
    productionData.forEach((prod, index) => {
      console.log(`📦 Record ${index + 1}:`, {
        id: prod._id,
        recipe: prod.recipe?.name || 'No recipe',
        actual: prod.actualQuantity,
        expected: prod.expectedQuantity,
        date: prod.createdAt
      });
    });

    const formattedData = productionData.map(prod => {
      // حساب الهدر إذا لم يكن موجوداً
      const totalWaste = prod.wastes?.reduce((sum, waste) => {
        return sum + (waste.quantity || 0);
      }, 0) || 0;

      // حساب الكفاءة إذا لم تكن موجودة
      let efficiency = prod.efficiency;
      if (!efficiency && prod.expectedQuantity && prod.expectedQuantity > 0) {
        efficiency = ((prod.actualQuantity / prod.expectedQuantity) * 100).toFixed(2);
      }

      return {
        recipeName: prod.recipe?.name || "غير معروف",
        expected: prod.expectedQuantity || 0,
        actual: prod.actualQuantity || 0,
        efficiency: efficiency ? `${efficiency}%` : "0%",
        unit: prod.recipe?.productionUnit || "قطعة",
        waste: totalWaste,
        date: prod.createdAt
      };
    });

    console.log(`🎯 Final formatted data: ${formattedData.length} records`);
    return formattedData;

  } catch (error) {
    console.error('❌ Error in production report:', error);
    throw error;
  }
};
// 📝 تقرير الاستهلاك
const generateConsumptionReport = async (query, branch) => {
  let consumptionQuery = { ...query };
  if (branch) {
    consumptionQuery.branch = branch;
  }

  const consumptionData = await Consumption.find(consumptionQuery)
    .populate("item", "name unit price")
    .select("item quantity purpose cost createdAt")
    .sort({ createdAt: -1 });

  return consumptionData.map(cons => ({
    itemName: cons.item?.name || "غير معروف",
    quantity: cons.quantity,
    unit: cons.item?.unit || "غير معروف",
    purpose: cons.purpose || "غير محدد",
    cost: cons.cost || (cons.quantity * (cons.item?.price || 0)),
    date: cons.createdAt
  }));
};

// ♻️ تقرير الهدر
const generateWasteReport = async (query, branch) => {
  let productionQuery = { ...query };
  if (branch) {
    productionQuery.branch = branch;
  }

  const wasteData = await Production.aggregate([
    { $match: productionQuery },
    { $unwind: "$wastes" },
    {
      $lookup: {
        from: "inventories",
        localField: "wastes.item",
        foreignField: "_id",
        as: "itemData"
      }
    },
    {
      $group: {
        _id: "$wastes.item",
        totalWaste: { $sum: "$wastes.quantity" },
        itemName: { $first: { $arrayElemAt: ["$itemData.name", 0] } },
        unit: { $first: { $arrayElemAt: ["$itemData.unit", 0] } },
        price: { $first: { $arrayElemAt: ["$itemData.price", 0] } }
      }
    },
    {
      $project: {
        itemName: 1,
        totalWaste: 1,
        unit: 1,
        totalCost: { $multiply: ["$totalWaste", "$price"] },
        wasteValue: { $round: [{ $multiply: ["$totalWaste", "$price"] }, 2] }
      }
    },
    { $sort: { totalWaste: -1 } }
  ]);

  return wasteData;
};

// 💰 التقرير المالي
const generateFinancialReport = async (query, branch) => {
  let orderQuery = { ...query };
  if (branch) {
    orderQuery.branch = branch;
  }

  const financialData = await Order.aggregate([
    { $match: orderQuery },
    {
      $group: {
        _id: null,
        totalRevenue: { $sum: "$totalPrice" },
        totalOrders: { $sum: 1 },
        completedRevenue: {
          $sum: {
            $cond: [{ $in: ["$status", ["delivered", "completed"]] }, "$totalPrice", 0]
          }
        },
        pendingRevenue: {
          $sum: {
            $cond: [{ $in: ["$status", ["pending", "processing"]] }, "$totalPrice", 0]
          }
        }
      }
    },
    {
      $project: {
        totalRevenue: 1,
        totalOrders: 1,
        completedRevenue: 1,
        pendingRevenue: 1,
        averageOrderValue: { $round: [{ $divide: ["$totalRevenue", "$totalOrders"] }, 2] },
        completionRate: {
          $round: [
            { $multiply: [{ $divide: ["$completedRevenue", "$totalRevenue"] }, 100] },
            2
          ]
        }
      }
    }
  ]);

  return financialData.length > 0 ? [financialData[0]] : [];
};

// 📤 تقرير الطلبات
const generateOrdersReport = async (query, branch) => {
  let orderQuery = { ...query };
  if (branch) {
    orderQuery.branch = branch;
  }

  const ordersData = await Order.find(orderQuery)
    .populate("items.item", "name unit price")
    .select("orderNumber branch items totalPrice status createdAt")
    .sort({ createdAt: -1 });

  return ordersData.map(order => ({
    orderNumber: order.orderNumber,
    branch: order.branch,
    totalItems: order.items.length,
    totalPrice: order.totalPrice,
    status: order.status,
    date: order.createdAt,
    items: order.items.map(item => ({
      name: item.item?.name,
      quantity: item.quantity,
      unit: item.item?.unit,
      price: item.item?.price
    }))
  }));
};

// 📦 تقرير مخزون الفرع
const generateBranchInventoryReport = async (branch) => {
  let branchQuery = {};
  if (branch) {
    branchQuery.branch = branch;
  }

  const branchInventoryData = await BranchInventory.find(branchQuery)
    .populate("item", "name unit price")
    .select("branch item quantity minStock updatedAt")
    .sort({ branch: 1, quantity: 1 });

  return branchInventoryData.map(inv => ({
    branch: inv.branch,
    itemName: inv.item?.name || "غير معروف",
    quantity: inv.quantity,
    unit: inv.item?.unit || "غير معروف",
    minStock: inv.minStock || 0,
    status: inv.quantity === 0 ? "نفذ" : 
            inv.quantity <= inv.minStock ? "منخفض" : "متوفر",
    lastUpdated: inv.updatedAt
  }));
};

// 📊 تقرير استهلاك الفرع
const generateBranchConsumptionReport = async (query, branch) => {
  let consumptionQuery = { ...query };
  if (branch) {
    consumptionQuery.branch = branch;
  }

  const branchConsumptionData = await Consumption.aggregate([
    { $match: consumptionQuery },
    {
      $lookup: {
        from: "inventories",
        localField: "item",
        foreignField: "_id",
        as: "itemData"
      }
    },
    {
      $group: {
        _id: "$branch",
        totalConsumption: { $sum: "$quantity" },
        totalCost: {
          $sum: {
            $multiply: [
              "$quantity",
              { $arrayElemAt: ["$itemData.price", 0] }
            ]
          }
        },
        items: {
          $push: {
            itemName: { $arrayElemAt: ["$itemData.name", 0] },
            quantity: "$quantity",
            unit: { $arrayElemAt: ["$itemData.unit", 0] },
            purpose: "$purpose",
            date: "$createdAt"
          }
        }
      }
    },
    {
      $project: {
        branch: "$_id",
        totalConsumption: 1,
        totalCost: { $round: ["$totalCost", 2] },
        averageConsumption: { $round: [{ $divide: ["$totalConsumption", { $size: "$items" }] }, 2] },
        items: 1
      }
    }
  ]);

  return branchConsumptionData;
};

// 📈 تقرير أداء الفرع
const generateBranchPerformanceReport = async (query, branch) => {
  let branchQuery = { ...query };
  if (branch) {
    branchQuery.branch = branch;
  }

  const performanceData = await Order.aggregate([
    { $match: branchQuery },
    {
      $group: {
        _id: "$branch",
        totalOrders: { $sum: 1 },
        completedOrders: {
          $sum: { $cond: [{ $in: ["$status", ["delivered", "completed"]] }, 1, 0] }
        },
        totalRevenue: { $sum: "$totalPrice" },
        averageProcessingTime: { $avg: "$processingTime" }
      }
    },
    {
      $project: {
        branch: "$_id",
        totalOrders: 1,
        completedOrders: 1,
        totalRevenue: 1,
        completionRate: {
          $round: [
            { $multiply: [{ $divide: ["$completedOrders", "$totalOrders"] }, 100] },
            2
          ]
        },
        averageOrderValue: { $round: [{ $divide: ["$totalRevenue", "$totalOrders"] }, 2] },
        performanceLevel: {
          $switch: {
            branches: [
              {
                case: { $gte: [{ $divide: ["$completedOrders", "$totalOrders"] }, 0.9] },
                then: "ممتاز"
              },
              {
                case: { $gte: [{ $divide: ["$completedOrders", "$totalOrders"] }, 0.7] },
                then: "جيد"
              },
              {
                case: { $gte: [{ $divide: ["$completedOrders", "$totalOrders"] }, 0.5] },
                then: "متوسط"
              }
            ],
            default: "ضعيف"
          }
        }
      }
    },
    { $sort: { completionRate: -1 } }
  ]);

  return performanceData;
};