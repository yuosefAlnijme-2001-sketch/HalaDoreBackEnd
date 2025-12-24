const mongoose = require("mongoose");

const orderSchema = new mongoose.Schema(
  {
    branch: { type: String, required: true },
    item: { 
      _id: { type: mongoose.Schema.Types.ObjectId, ref: "Inventory", required: true },
      name: { type: String, required: true },
      unit: { type: String, required: true },
      price: { type: Number, required: true }
    },
    quantity: { type: Number, required: true },
    approvedQuantity: { type: Number, default: 0 },
    priority: { type: String, enum: ["urgent", "important", "normal", "scheduled"], default: "normal" },
    notes: { type: String, default: "" },
    status: {
      type: String,
      enum: [
        "draft", "sent", "reviewing", "approved", "partially-approved",
        "rejected", "preparing", "ready", "shipped",
        "delivered", "not-delivered"
      ],
      default: "draft",
    },
    totalPrice: { type: Number, default: 0 },
    reason: { type: String, default: "" },
    tracking: {
      sent: { timestamp: Date, user: String },
      reviewing: { timestamp: Date, user: String },
      approved: { timestamp: Date, user: String, notes: String },
      preparing: { timestamp: Date, user: String },
      ready: { timestamp: Date, user: String },
      shipped: { timestamp: Date, user: String, estimatedDelivery: Date },
      delivered: { timestamp: Date, user: String, confirmed: Boolean },
      not_delivered: { timestamp: Date, user: String, reason: String }
    },
     consumedQuantity: {
    type: Number,
    default: 0
  },
  remainingQuantity: {
    type: Number,
    default: function() {
      return this.approvedQuantity || this.quantity;
    }
  }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Order", orderSchema);