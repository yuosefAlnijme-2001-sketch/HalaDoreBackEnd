// controllers/branchReportController.js
import BranchInventory from "../models/BranchInventory.js";
import BranchConsumption from "../models/BranchConsumption.js";
import Order from "../models/Order.js";
import Inventory from "../models/Inventory.js";
import { toGregorian } from 'hijri-converter';
export const getBranchReports = async (req, res) => {
  try {
    const { branch, reportType, startDate, endDate } = req.query;
    
    console.log("📊 Request params:", { branch, reportType, startDate, endDate });

    if (!branch) {
      return res.status(400).json({ error: "يجب تحديد اسم الفرع" });
    }

    if (!reportType) {
      return res.status(400).json({ error: "يجب تحديد نوع التقرير" });
    }

    // تحويل التواريخ من هجري إلى ميلادي إذا لزم الأمر
    let start = startDate ? parseHijriDate(startDate) : new Date();
    let end = endDate ? parseHijriDate(endDate) : new Date();
    
    // إذا لم يتم تحديد تاريخ، استخدم آخر 30 يوم
    if (!startDate) {
      start.setDate(start.getDate() - 30);
    }
    
    if (!endDate) {
      end.setHours(23, 59, 59, 999);
    }

    // استخدام UTC لتجنب مشاكل التوقيت
    start = new Date(Date.UTC(start.getFullYear(), start.getMonth(), start.getDate(), 0, 0, 0, 0));
    end = new Date(Date.UTC(end.getFullYear(), end.getMonth(), end.getDate(), 23, 59, 59, 999));

    console.log("📅 Date range (UTC):", { start, end });

    let reportData = {};

    switch (reportType) {
      case "orders":
        reportData = await getOrdersReport(branch, start, end);
        break;
      
      case "inventory":
        reportData = await getInventoryReport(branch);
        break;
      
      case "consumption":
        reportData = await getConsumptionReport(branch, start, end);
        break;
      
      case "performance":
        reportData = await getPerformanceReport(branch, start, end);
        break;
      
      default:
        return res.status(400).json({ error: "نوع التقرير غير صالح" });
    }

    const response = {
      success: true,
      reportType,
      branch,
      period: { startDate: start, endDate: end },
      ...reportData
    };

    console.log("✅ Report generated successfully");
    res.json(response);

  } catch (err) {
    console.error("❌ Error in getBranchReports:", err);
    res.status(500).json({ error: "حدث خطأ أثناء جلب تقارير الفرع" });
  }
};

// دالة لتحويل التاريخ الهجري إلى ميلادي
function parseHijriDate(hijriDate) {
  try {
    // إذا كان التاريخ بصيغة هجري مثل "1446-10-12"
    if (typeof hijriDate === 'string' && hijriDate.includes('-')) {
      const [year, month, day] = hijriDate.split('-').map(num => parseInt(num));
      
      // استخدام المكتبة للتحويل الدقيق
      const gregorian = toGregorian(year, month, day);
      
      // إنشاء تاريخ ميلادي
      const gregorianDate = new Date(gregorian.gy, gregorian.gm - 1, gregorian.gd);
      
      console.log(`🔄 Converted Hijri ${hijriDate} to Gregorian ${gregorianDate.toISOString()}`);
      
      return gregorianDate;
    }
    
    // إذا كان التاريخ ميلادي، إرجاعه كما هو
    return new Date(hijriDate);
  } catch (error) {
    console.error('❌ Error converting Hijri date:', error, hijriDate);
    // في حالة الخطأ، إرجاع تاريخ اليوم
    return new Date();
  }
}

// تقرير الطلبات
async function getOrdersReport(branch, start, end) {
  try {
    const orders = await Order.find({
      branch,
      createdAt: { $gte: start, $lte: end }
    })
    .populate('item', 'name unit')
    .sort({ createdAt: -1 });

    console.log(`📋 Found ${orders.length} orders for branch ${branch}`);

    const ordersByStatus = orders.reduce((acc, order) => {
      acc[order.status] = (acc[order.status] || 0) + 1;
      return acc;
    }, {});

    const totalValue = orders.reduce((sum, order) => sum + (order.totalPrice || 0), 0);

    return {
      summary: {
        totalOrders: orders.length,
        totalValue,
        ordersByStatus
      },
      details: orders.map(order => ({
        id: order._id,
        orderNumber: `ORD-${order._id.toString().slice(-6)}`,
        materialName: order.item?.name || "غير معروف",
        materialUnit: order.item?.unit || "-",
        quantity: order.quantity,
        approvedQuantity: order.approvedQuantity,
        status: order.status,
        priority: order.priority,
        totalPrice: order.totalPrice || 0,
        createdAt: order.createdAt,
        notes: order.notes
      }))
    };
  } catch (error) {
    console.error("❌ Error in orders report:", error);
    return {
      summary: { totalOrders: 0, totalValue: 0, ordersByStatus: {} },
      details: []
    };
  }
}

// تقرير المخزون
async function getInventoryReport(branch) {
  try {
    const branchInventory = await BranchInventory.find({ branch })
      .populate('item._id', 'name unit')
      .sort({ updatedAt: -1 });

    console.log(`📦 Found ${branchInventory.length} inventory items for branch ${branch}`);
    
    const inventoryDetails = branchInventory.map((item) => {
      const materialName = item.item?.name || "غير معروف";
      const unit = item.item?.unit || "-";
      const currentQuantity = item.quantity || 0;
      
      const minStock = calculateMinStock(currentQuantity);
      
      return {
        id: item._id,
        materialName: materialName,
        unit: unit,
        currentQuantity: currentQuantity,
        minStock: minStock,
        status: currentQuantity <= minStock ? "منخفض" : "جيد",
        totalValue: item.totalValue || 0,
        lastUpdated: item.updatedAt,
        lastReceived: item.lastReceived,
        receivedOrdersCount: item.receivedFromOrders?.length || 0
      };
    });

    const lowStockItems = inventoryDetails.filter(item => item.status === "منخفض");

    return {
      summary: {
        totalItems: inventoryDetails.length,
        lowStockItems: lowStockItems.length,
        totalQuantity: inventoryDetails.reduce((sum, item) => sum + (item.currentQuantity || 0), 0),
        totalValue: inventoryDetails.reduce((sum, item) => sum + (item.totalValue || 0), 0),
        lowStockPercentage: inventoryDetails.length > 0 ? 
          ((lowStockItems.length / inventoryDetails.length) * 100).toFixed(1) : 0
      },
      details: inventoryDetails
    };
  } catch (error) {
    console.error("❌ Error in inventory report:", error);
    return {
      summary: { 
        totalItems: 0, 
        lowStockItems: 0, 
        totalQuantity: 0, 
        totalValue: 0,
        lowStockPercentage: 0 
      },
      details: []
    };
  }
}

// تقرير الاستهلاك - معدل مع إضافة إجمالي الاستلام
async function getConsumptionReport(branch, start, end) {
  try {
    console.log(`🔍 Searching consumption for branch: ${branch}, from: ${start}, to: ${end}`);
    
    // البحث باستخدام UTC لتجنب مشاكل التوقيت
    const consumptionData = await BranchConsumption.find({
      branch: branch,
      date: { 
        $gte: start,
        $lte: end
      }
    })
    .populate('orderId', 'orderNumber')
    .populate('itemId', 'name unit')
    .sort({ date: -1 });

    console.log(`📈 Found ${consumptionData.length} consumption records for branch ${branch}`);

    // إذا لم توجد بيانات
    if (consumptionData.length === 0) {
      return {
        summary: { 
          totalRecords: 0, 
          totalMaterials: 0, 
          totalConsumption: 0, 
          totalCost: 0,
          totalOrders: 0,
          averageCostPerUnit: 0,
          purposeDistribution: {} 
        },
        details: [],
        rawData: []
      };
    }

    // تجميع البيانات حسب المادة للحصول على الكمية المستلمة وعدد الطلبات
    const groupedByItem = consumptionData.reduce((acc, record) => {
      const itemName = record.itemName || record.itemId?.name || "غير معروف";
      const itemUnit = record.itemUnit || record.itemId?.unit || "-";
      
      if (!acc[itemName]) {
        acc[itemName] = {
          materialName: itemName,
          unit: itemUnit,
          totalQuantity: 0,
          totalCost: 0,
          orderIds: new Set(), // استخدام Set لحساب عدد الطلبات الفريدة
          records: [],
          lastConsumption: null
        };
      }
      
      acc[itemName].totalQuantity += record.quantity || 0;
      acc[itemName].totalCost += record.totalCost || 0;
      
      // إضافة رقم الطلب إلى Set للحصول على عدد الطلبات الفريدة
      if (record.orderId) {
        acc[itemName].orderIds.add(record.orderId.toString());
      }
      
      acc[itemName].records.push(record);
      
      // تحديث آخر تاريخ استهلاك
      const recordDate = new Date(record.date);
      if (!acc[itemName].lastConsumption || recordDate > acc[itemName].lastConsumption) {
        acc[itemName].lastConsumption = recordDate;
      }
      
      return acc;
    }, {});

    // تحويل الكائن إلى مصفوفة مع الأعمدة المطلوبة
    const consumptionSummary = Object.values(groupedByItem).map(item => ({
      materialName: item.materialName,
      unit: item.unit,
      totalReceived: item.totalQuantity, // الكمية المستلمة
      ordersCount: item.orderIds.size, // عدد الطلبات الفريدة
      lastReceived: item.lastConsumption, // آخر استلام
      totalCost: item.totalCost // إجمالي الاستلام (التكلفة الإجمالية)
    }));

    // إحصائيات عامة
    const totalConsumption = consumptionSummary.reduce((sum, item) => sum + (item.totalReceived || 0), 0);
    const totalCostAll = consumptionSummary.reduce((sum, item) => sum + (item.totalCost || 0), 0);
    const totalRecords = consumptionData.length;
    const totalOrders = new Set(consumptionData.map(record => record.orderId?.toString()).filter(Boolean)).size;

    // تجميع حسب الغرض
    const purposeSummary = consumptionData.reduce((acc, record) => {
      const purpose = record.purpose || "أخرى";
      acc[purpose] = (acc[purpose] || 0) + (record.quantity || 0);
      return acc;
    }, {});

    return {
      summary: {
        totalRecords: totalRecords,
        totalMaterials: consumptionSummary.length,
        totalConsumption: totalConsumption,
        totalCost: totalCostAll,
        totalOrders: totalOrders,
        averageCostPerUnit: totalConsumption > 0 ? (totalCostAll / totalConsumption).toFixed(2) : 0,
        purposeDistribution: purposeSummary
      },
      details: consumptionSummary.sort((a, b) => b.totalReceived - a.totalReceived),
      rawData: consumptionData.map(record => ({
        id: record._id,
        date: record.date,
        materialName: record.itemName || record.itemId?.name || "غير معروف",
        unit: record.itemUnit || record.itemId?.unit || "-",
        quantity: record.quantity,
        unitPrice: record.unitPrice,
        totalCost: record.totalCost,
        purpose: record.purpose,
        orderNumber: record.orderId?.orderNumber || `ORD-${record.orderId?.toString().slice(-6) || 'N/A'}`,
        createdAt: record.createdAt
      }))
    };
  } catch (error) {
    console.error("❌ Error in consumption report:", error);
    return {
      summary: { 
        totalRecords: 0, 
        totalMaterials: 0, 
        totalConsumption: 0, 
        totalCost: 0,
        totalOrders: 0,
        averageCostPerUnit: 0,
        purposeDistribution: {} 
      },
      details: [],
      rawData: []
    };
  }
}

// تقرير الأداء
async function getPerformanceReport(branch, start, end) {
  try {
    const orders = await Order.find({
      branch,
      createdAt: { $gte: start, $lte: end }
    })
    .populate('item', 'name')
    .sort({ createdAt: -1 });

    console.log(`🎯 Found ${orders.length} orders for performance report`);

    const statusCounts = orders.reduce((acc, order) => {
      acc[order.status] = (acc[order.status] || 0) + 1;
      return acc;
    }, {});

    const approvedOrders = orders.filter(order => 
      ['approved', 'delivered', 'partially-approved'].includes(order.status)
    );

    const completedOrders = orders.filter(order => 
      ['delivered', 'shipped'].includes(order.status)
    );

    const totalApprovedValue = approvedOrders.reduce((sum, order) => 
      sum + (order.totalPrice || 0), 0
    );

    const approvalRate = orders.length > 0 ? 
      (approvedOrders.length / orders.length * 100).toFixed(1) : 0;

    const completionRate = orders.length > 0 ? 
      (completedOrders.length / orders.length * 100).toFixed(1) : 0;

    return {
      summary: {
        totalOrders: orders.length,
        approvedOrders: approvedOrders.length,
        completedOrders: completedOrders.length,
        approvalRate: parseFloat(approvalRate),
        completionRate: parseFloat(completionRate),
        totalValue: totalApprovedValue,
        statusDistribution: statusCounts
      },
      details: orders.map(order => ({
        id: order._id,
        orderNumber: `ORD-${order._id.toString().slice(-6)}`,
        materialName: order.item?.name || "غير معروف",
        status: order.status,
        priority: order.priority,
        quantity: order.quantity,
        approvedQuantity: order.approvedQuantity,
        totalPrice: order.totalPrice || 0,
        createdAt: order.createdAt,
        updatedAt: order.updatedAt
      }))
    };
  } catch (error) {
    console.error("❌ Error in performance report:", error);
    return {
      summary: { 
        totalOrders: 0, 
        approvedOrders: 0, 
        completedOrders: 0,
        approvalRate: 0, 
        completionRate: 0,
        totalValue: 0, 
        statusDistribution: {} 
      },
      details: []
    };
  }
}

// دالة مساعدة لحساب الحد الأدنى للتخزين
function calculateMinStock(currentQuantity) {
  if (currentQuantity === 0) return 0;
  return Math.max(5, Math.floor(currentQuantity * 0.2));
}