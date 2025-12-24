const mongoose = require("mongoose");

const inventorySchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
  },
  unit: {
    type: String,
    enum: [
      "كيلو", "لتر", "قطعة", "جرام", "مل", "حبه", "شدة", "باكيت", 
      "علبة", // ✅ نضيف علبة
      "كرتون", "زجاجة", "علبة", "كيس", "عبوة", "متر", "سم" // ✅ نضيف وحدات إضافية
    ],// 👈 أضفنا "باكيت"
    required: true,
  },
  quantity: {
    type: Number,
    default: 0,
  },
  price: {
    type: Number,
    default: 0,
  },
  type: {
    type: String,
    enum: ["رئيسي", "فرعي", "خام", "منتج_نهائي"],
  },
  isFinishedProduct: {
    type: Boolean,
    default: false
  },
  fromDailyProduction: {
    type: Boolean,
    default: false
  },
  productionDate: {
    type: Date,
    default: Date.now
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model("Inventory", inventorySchema);