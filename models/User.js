// models/User.js
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const userSchema = new mongoose.Schema({
  username: {
    type: String,
    required: [true, "اسم المستخدم مطلوب"],
    unique: true,
    trim: true,
    minlength: [3, "اسم المستخدم يجب أن يكون على الأقل 3 أحرف"],
    maxlength: [50, "اسم المستخدم يجب أن لا يتجاوز 50 حرف"],
  },
  email: {
    type: String,
    required: [true, "البريد الإلكتروني مطلوب"],
    unique: true,
    trim: true,
    lowercase: true,
    match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, "البريد الإلكتروني غير صالح"],
  },
  password: {
    type: String,
    required: [true, "كلمة المرور مطلوبة"],
    minlength: [6, "كلمة المرور يجب أن تكون على الأقل 6 أحرف"],
  },
  branchName: {
    type: String,
    trim: true,
    required: function () {
      return this.role === "branch";
    },
  },
  role: {
    type: String,
    enum: ["admin", "branch"],
    default: "branch",
  },
  isActive: {
    type: Boolean,
    default: true,
  },
  lastLogin: Date,
}, { 
  timestamps: true 
});

// تشفير كلمة المرور قبل الحفظ
userSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next();
  
  try {
    const salt = await bcrypt.genSalt(12);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

// مقارنة كلمة المرور
userSchema.methods.comparePassword = async function (candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

// إخفاء كلمة المرور عند التحويل إلى JSON
userSchema.methods.toJSON = function () {
  const user = this.toObject();
  delete user.password;
  return user;
};

module.exports = mongoose.model("User", userSchema);

