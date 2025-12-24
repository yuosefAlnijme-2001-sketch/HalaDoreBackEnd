const Order = require("../models/Order");
const Inventory = require("../models/Inventory");
const BranchInventory = require("../models/BranchInventory");
const mongoose = require("mongoose");

// 📥 إنشاء طلب جديد
exports.createOrder = async (req, res) => {
  try {
    const { branch, itemId, quantity, priority, notes, status } = req.body;
    const item = await Inventory.findById(itemId);
    if (!item) return res.status(404).json({ message: "المادة غير موجودة" });

    // التحقق من توفر المخزون
    if (item.quantity < quantity) {
      return res.status(400).json({ message: `الكمية المطلوبة (${quantity}) غير متوفرة في المخزون. المتوفر: ${item.quantity}` });
    }

    const totalPrice = item.price * quantity;
    const order = await Order.create({
      branch,
      item: {
        _id: item._id,
        name: item.name,
        unit: item.unit,
        price: item.price
      },
      quantity,
      approvedQuantity: 0,
      priority,
      notes,
      status: status || "sent",
      totalPrice,
      tracking: {
        sent: { timestamp: new Date(), user: branch }
      }
    });

    res.status(201).json({ order });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// 📋 جلب جميع الطلبات مع الفلاتر
exports.getAllOrders = async (req, res) => {
  try {
    const { branch, status, priority } = req.query;
    let filter = {};
    if (branch && branch !== 'all') filter.branch = branch;
    if (status && status !== 'all') filter.status = status;
    if (priority && priority !== 'all') filter.priority = priority;

    const orders = await Order.find(filter).sort({ createdAt: -1 });
    res.json(orders);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// 📋 جلب طلبات فرع معين
exports.getBranchOrders = async (req, res) => {
  try {
    const { branch } = req.params;
    const orders = await Order.find({ branch }).sort({ createdAt: -1 });
    res.json(orders);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// 🔄 تحديث حالة الطلب مع إدارة المخزون - الحل الأكيد
exports.updateOrderStatus = async (req, res) => {
  try {
    const orderId = req.params.id;
    const { status, reason, approvedQuantity } = req.body;
    
    console.log('\n=== 🚨 بدء تحديث حالة الطلب ===');
    console.log('الطلب:', orderId);
    console.log('الحالة الجديدة:', status);

    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({ message: "الطلب غير موجود" });
    }

    const oldStatus = order.status;
    console.log('الحالة القديمة:', oldStatus);

    // تحديث الحقول
    order.status = status;
    if (reason !== undefined) order.reason = reason;
    if (approvedQuantity !== undefined) order.approvedQuantity = approvedQuantity;

    // تحديث التتبع
    if (!order.tracking) order.tracking = {};
    
    if (status === "reviewing") {
      order.tracking.reviewing = { timestamp: new Date(), user: "admin" };
    } else if (status === "approved" || status === "partially-approved") {
      order.tracking.approved = { 
        timestamp: new Date(), 
        user: "admin", 
        notes: approvedQuantity ? `تم اعتماد ${approvedQuantity} من ${order.quantity}` : "تم الاعتماد الكامل" 
      };
    } else if (status === "preparing") {
      order.tracking.preparing = { timestamp: new Date(), user: "admin" };
    } else if (status === "ready") {
      order.tracking.ready = { timestamp: new Date(), user: "admin" };
    } else if (status === "shipped") {
      order.tracking.shipped = { 
        timestamp: new Date(), 
        user: "admin", 
        estimatedDelivery: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000) 
      };
    } else if (status === "delivered") {
      order.tracking.delivered = { 
        timestamp: new Date(), 
        user: order.branch, 
        confirmed: true 
      };
    } else if (status === "not-delivered") {
      order.tracking.not_delivered = { 
        timestamp: new Date(), 
        user: order.branch, 
        reason: reason 
      };
    }

    order.updatedAt = new Date();
    await order.save();
    console.log('✅ تم تحديث حالة الطلب في قاعدة البيانات');

    // 🔥 الحل الأكيد: إدارة المخزون مباشرة هنا
    console.log('🔄 بدء إدارة المخزون مباشرة...');
    try {
      await handleInventoryManagementDirect(order, oldStatus, status, approvedQuantity);
      console.log('✅ تمت إدارة المخزون بنجاح');
    } catch (inventoryError) {
      console.error('❌ خطأ في إدارة المخزون:', inventoryError);
      // لا نرجع خطأ لأن الطلب تم تحديثه بنجاح
    }

    const updatedOrder = await Order.findById(orderId);
    res.json({ order: updatedOrder });

  } catch (err) {
    console.error("❌ updateOrderStatus error:", err);
    res.status(500).json({ message: err.message || "خطأ في تحديث حالة الطلب" });
  }
};

// 🔧 دالة إدارة المخزون المباشرة 
const handleInventoryManagementDirect = async (order, oldStatus, newStatus, approvedQuantity) => {
  console.log('\n=== 🚨 بدء إدارة المخزون المباشرة ===');
  console.log('الطلب:', order._id);
  console.log('الفرع:', order.branch);
  console.log('المادة:', order.item.name);
  console.log('من:', oldStatus, '→ إلى:', newStatus);

  const itemId = order.item._id;
  const branch = order.branch;
  const finalQuantity = approvedQuantity || order.quantity;

  // 📥 إذا تم الاعتماد من المركز الرئيسي - يخصم من المخزون الرئيسي
  if ((newStatus === "approved" || newStatus === "partially-approved") && 
      oldStatus !== "approved" && oldStatus !== "partially-approved") {
    console.log('✅ تم الاعتماد من المركز الرئيسي، سيتم خصم من المخزون الرئيسي');
    await Inventory.findByIdAndUpdate(itemId, { 
      $inc: { quantity: -finalQuantity } 
    });
    console.log(`✅ تم خصم ${finalQuantity} ${order.item.unit} من مخزون المركز للمادة ${order.item.name}`);
  }

  // ↩️ إذا تم الرفض بعد الاعتماد - يرجع للمخزون الرئيسي
  if (newStatus === "rejected" && (oldStatus === "approved" || oldStatus === "partially-approved")) {
    console.log('↩️ تم الرفض بعد الاعتماد، سيتم إرجاع الكمية للمخزون الرئيسي');
    await Inventory.findByIdAndUpdate(itemId, { 
      $inc: { quantity: finalQuantity } 
    });
    console.log(`↩️ تم إرجاع ${finalQuantity} ${order.item.unit} إلى مخزون المركز للمادة ${order.item.name}`);
  }

  // 📦 الحل الأكيد: إذا تم الاستلام من الفرع الفرعي - يضاف للمخزون الفرعي
  if (newStatus === "delivered" && oldStatus !== "delivered") {
    console.log('🚨 تم استلام الطلب من الفرع! سيتم إضافة للمخزون الفرعي');
    
    const qtyToAdd = order.approvedQuantity || order.quantity;
    const cost = order.totalPrice;
    
    console.log(`📦 بيانات الإضافة للمخزون الفرعي: ${qtyToAdd} ${order.item.unit} - ${cost} ر.س`);

    try {
      // البحث في مخزون الفرع
      console.log('🔍 البحث في مخزون الفرع...');
      const existing = await BranchInventory.findOne({ 
        branch: branch, 
        "item._id": itemId 
      });
      
      console.log('📊 نتيجة البحث:', existing ? 'موجود' : 'غير موجود');

      if (existing) {
        console.log('✅ العنصر موجود مسبقاً، سيتم التحديث');
        console.log(`الكمية الحالية: ${existing.quantity} → الجديدة: ${existing.quantity + qtyToAdd}`);
        
        // تحديث العنصر الموجود
        existing.quantity += qtyToAdd;
        existing.totalValue += cost;
        existing.lastReceived = new Date();
        
        if (!existing.receivedFromOrders) {
          existing.receivedFromOrders = [];
        }
        
        existing.receivedFromOrders.push({
          orderId: order._id,
          quantity: qtyToAdd,
          receivedAt: new Date(),
          cost: cost
        });
        
        await existing.save();
        console.log(`📦 تم تحديث مخزون فرع ${branch} للمادة ${order.item.name} إلى ${existing.quantity} ${order.item.unit}`);
      } else {
        console.log('🆕 العنصر غير موجود، سيتم الإنشاء');
        
        // إنشاء عنصر جديد في المخزون الفرعي
        const newBranchItem = await BranchInventory.create({
          branch: branch,
          item: {
            _id: order.item._id,
            name: order.item.name,
            unit: order.item.unit,
            price: order.item.price
          },
          quantity: qtyToAdd,
          totalValue: cost,
          lastReceived: new Date(),
          receivedFromOrders: [{
            orderId: order._id,
            quantity: qtyToAdd,
            receivedAt: new Date(),
            cost: cost
          }]
        });
        
        console.log('📦 تم إنشاء عنصر جديد في مخزون فرع', branch);
        console.log(`📦 التفاصيل: ${order.item.name} - ${qtyToAdd} ${order.item.unit} - ${cost} ر.س`);
      }

      // التحقق النهائي
      console.log('🔍 التحقق النهائي من الحفظ...');
      const verifyItem = await BranchInventory.findOne({ 
        branch: branch, 
        "item._id": itemId 
      });
      
      if (verifyItem) {
        console.log('✅ تم التحقق: العنصر موجود في المخزون الفرعي');
        console.log(`📊 الكمية: ${verifyItem.quantity} ${verifyItem.item.unit}`);
        console.log(`💰 القيمة: ${verifyItem.totalValue} ر.س`);
      } else {
        console.error('❌ فشل التحقق: العنصر غير موجود في المخخزون الفرعي بعد الحفظ!');
      }
      
    } catch (error) {
      console.error('❌ خطأ في إضافة للمخزون الفرعي:', error);
      throw error;
    }
  }

  // 🗑️ إذا تم الإلغاء بعد الاستلام - يخصم من المخزون الفرعي
  if (newStatus === "not-delivered" && oldStatus === "delivered") {
    console.log('🗑️ تم الإبلاغ بعدم الاستلام، سيتم خصم من المخزون الفرعي');
    const qtyToRemove = order.approvedQuantity || order.quantity;
    const costToRemove = order.totalPrice;

    // إزالة من مخزون الفرع
    const branchItem = await BranchInventory.findOne({ 
      branch: branch, 
      "item._id": itemId 
    });
    
    if (branchItem) {
      branchItem.quantity = Math.max(0, branchItem.quantity - qtyToRemove);
      branchItem.totalValue = Math.max(0, branchItem.totalValue - costToRemove);
      
      if (branchItem.quantity === 0) {
        await BranchInventory.findByIdAndDelete(branchItem._id);
        console.log(`🗑️ تم حذف المادة ${order.item.name} من مخزون فرع ${branch}`);
      } else {
        branchItem.updatedAt = new Date();
        await branchItem.save();
        console.log(`🗑️ تم خصم ${qtyToRemove} ${order.item.unit} من مخزون فرع ${branch} للمادة ${order.item.name}`);
      }
    }
  }
  
  console.log('=== ✅ انتهت إدارة المخزون المباشرة ===\n');
};

// 📊 إحصائيات محدثة
exports.getOrdersStats = async (req, res) => {
  try {
    const { branch } = req.query;
    let match = {};
    if (branch && branch !== 'all') {
      match.branch = branch;
    }

    const stats = await Order.aggregate([
      { $match: match },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          sent: { $sum: { $cond: [{ $eq: ["$status", "sent"] }, 1, 0] } },
          reviewing: { $sum: { $cond: [{ $eq: ["$status", "reviewing"] }, 1, 0] } },
          approved: { $sum: { $cond: [{ $in: ["$status", ["approved", "partially-approved"]] }, 1, 0] } },
          preparing: { $sum: { $cond: [{ $eq: ["$status", "preparing"] }, 1, 0] } },
          shipped: { $sum: { $cond: [{ $eq: ["$status", "shipped"] }, 1, 0] } },
          delivered: { $sum: { $cond: [{ $eq: ["$status", "delivered"] }, 1, 0] } },
          totalValue: { $sum: "$totalPrice" }
        }
      }
    ]);

    const result = stats[0] || { 
      total: 0, 
      sent: 0, 
      reviewing: 0, 
      approved: 0, 
      preparing: 0, 
      shipped: 0, 
      delivered: 0, 
      totalValue: 0 
    };
    
    res.json(result);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// 🔧 إصلاح الطلبات المسلمة التي لم تضف للمخزون
exports.fixDeliveredOrders = async (req, res) => {
  try {
    const { branch } = req.body;
    console.log(`🔄 بدء إصلاح الطلبات المسلمة لفرع: ${branch}`);
    
    const deliveredOrders = await Order.find({ 
      branch: branch, 
      status: "delivered" 
    });
    
    console.log(`📦 عدد الطلبات المسلمة: ${deliveredOrders.length}`);
    
    let fixedCount = 0;
    
    for (let order of deliveredOrders) {
      try {
        // التحقق إذا الطلب مضاف للمخزون
        const existingInInventory = await BranchInventory.findOne({
          branch: branch,
          "item._id": order.item._id,
          "receivedFromOrders.orderId": order._id
        });
        
        if (existingInInventory) {
          console.log(`✅ الطلب مضاف مسبقاً للمخزون: ${order.item.name}`);
          continue;
        }
        
        console.log(`❌ الطلب غير مضاف للمخزون، سيتم الإضافة: ${order.item.name}`);
        
        // إضافة الطلب للمخزون
        const qtyToAdd = order.approvedQuantity || order.quantity;
        const cost = order.totalPrice;
        
        const existingItem = await BranchInventory.findOne({
          branch: branch,
          "item._id": order.item._id
        });
        
        if (existingItem) {
          existingItem.quantity += qtyToAdd;
          existingItem.totalValue += cost;
          existingItem.lastReceived = new Date();
          existingItem.receivedFromOrders.push({
            orderId: order._id,
            quantity: qtyToAdd,
            receivedAt: order.updatedAt,
            cost: cost
          });
          await existingItem.save();
          console.log(`✅ تم تحديث: ${order.item.name} - ${existingItem.quantity} ${order.item.unit}`);
        } else {
          await BranchInventory.create({
            branch: branch,
            item: order.item,
            quantity: qtyToAdd,
            totalValue: cost,
            lastReceived: order.updatedAt,
            receivedFromOrders: [{
              orderId: order._id,
              quantity: qtyToAdd,
              receivedAt: order.updatedAt,
              cost: cost
            }]
          });
          console.log(`✅ تم إنشاء: ${order.item.name} - ${qtyToAdd} ${order.item.unit}`);
        }
        
        fixedCount++;
      } catch (orderError) {
        console.error(`❌ خطأ في معالجة الطلب ${order._id}:`, orderError.message);
      }
    }
    
    res.json({ 
      message: `تم إصلاح ${fixedCount} طلب في فرع ${branch}`, 
      fixedCount, 
      totalOrders: deliveredOrders.length 
    });
    
  } catch (err) {
    console.error('❌ خطأ في إصلاح الطلبات:', err);
    res.status(500).json({ error: err.message });
  }
};