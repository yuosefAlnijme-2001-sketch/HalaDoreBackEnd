
const mongoose = require("mongoose");

const wasteSchema = new mongoose.Schema({
  item: { type: mongoose.Schema.Types.ObjectId, ref: "Inventory" },
  itemName: { type: String },
  consumedQty: Number,
  usedQty: Number,
  wastedQty: Number,
  wasteValue: Number,
  wastePercent: Number,
});

const productionSchema = new mongoose.Schema(
  {
    recipe: { type: mongoose.Schema.Types.ObjectId, ref: "Recipe" },
    expectedQuantity: Number,
    actualQuantity: Number,
    efficiency: Number,
    totalCost: Number,
    wastes: [wasteSchema],
    totalWasteValue: Number,
    finalProduct: { type: mongoose.Schema.Types.ObjectId, ref: "Inventory" },
    productionDate: { type: Date, default: Date.now }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Production", productionSchema);