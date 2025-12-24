const mongoose = require("mongoose");

const branchInventorySchema = new mongoose.Schema({
  branch: { 
    type: String, 
    required: true 
  },
  item: { 
    _id: { 
      type: mongoose.Schema.Types.ObjectId, 
      ref: "Inventory", 
      required: true 
    },
    name: { 
      type: String, 
      required: true 
    },
    unit: { 
      type: String, 
      required: true 
    },
    price: { 
      type: Number, 
      required: true, 
      default: 0 
    }
  },
  quantity: { 
    type: Number, 
    default: 0 
  },
  totalValue: { 
    type: Number, 
    default: 0 
  },
  receivedFromOrders: [{
    orderId: { 
      type: mongoose.Schema.Types.ObjectId, 
      ref: "Order" 
    },
    quantity: { 
      type: Number, 
      default: 0 
    },
    receivedAt: { 
      type: Date, 
      default: Date.now 
    },
    cost: { 
      type: Number, 
      default: 0 
    }
  }],
  lastReceived: { 
    type: Date, 
    default: Date.now 
  }
}, { 
  timestamps: true 
});

module.exports = mongoose.model("BranchInventory", branchInventorySchema);