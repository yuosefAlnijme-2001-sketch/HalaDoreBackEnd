// backend/models/Consumption.js
const mongoose = require("mongoose");

const consumptionSchema = new mongoose.Schema({
  item: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Inventory",
    required: true,
  },
  quantity: {
    type: Number,
    required: true,
  },
  unit: {
    type: String,
    required: true,
  },
  totalCost: {
    type: Number,
    required: true,
  },
  purpose: {
    type: String,
    enum: ["الإنتاج", "عمليات النظافة", "عمليات البيع", "أخرى"],
    default: "أخرى",
  },
  date: {
    type: Date,
    default: Date.now,
  }
});

module.exports = mongoose.model("Consumption", consumptionSchema);