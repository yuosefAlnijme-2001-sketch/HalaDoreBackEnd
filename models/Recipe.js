
const mongoose = require("mongoose");

const ingredientSchema = new mongoose.Schema({
  item: { type: mongoose.Schema.Types.ObjectId, ref: "Inventory" },
  itemName: { type: String, required: true },
  itemUnit: { type: String, required: true },
  itemPrice: { type: Number, required: true },
  quantity: { type: Number, required: true },
  note: { type: String, default: "" },
  cost: { type: Number, required: true },
});

const recipeSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  productionQuantity: { type: Number, required: true },
  productionUnit: { 
    type: String, 
    required: true,
    enum: [
      "كيلو", "لتر", "قطعة", "جرام", "مل", "حبه", "شدة", "باكيت",
      "علبة", "كرتون", "زجاجة", "كيس", "عبوة"
    ],
    default: "قطعة"
  },
  finalProduct: { type: mongoose.Schema.Types.ObjectId, ref: "Inventory", required: false },
  description: { type: String, default: "" },
  prepTime: { type: String, default: "" },
  ingredients: [ingredientSchema],
  totalCost: { type: Number, required: true },
}, { timestamps: true });

module.exports = mongoose.model("Recipe", recipeSchema);