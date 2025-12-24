// controllers/userController.js
const User = require("../models/User");
const jwt = require("jsonwebtoken");

// إنشاء توكن JWT
const generateToken = (userId) => {
  return jwt.sign({ userId }, process.env.JWT_SECRET, {
    expiresIn: "30d",
  });
};

// ✅ تسجيل مستخدم جديد
exports.registerUser = async (req, res) => {
  try {
    const { username, email, password, branchName, role } = req.body;

    console.log('📥 بيانات التسجيل المستلمة:', { username, email, branchName, role });

    // التحقق من البيانات الأساسية
    if (!username || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "اسم المستخدم، البريد الإلكتروني وكلمة المرور مطلوبة"
      });
    }

    // إذا كان المستخدم فرع، تحقق من اسم الفرع
    if (role === "branch" && !branchName) {
      return res.status(400).json({
        success: false,
        message: "اسم الفرع مطلوب للمستخدمين من نوع فرع"
      });
    }

    // التحقق من صحة البريد الإلكتروني
    const emailRegex = /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({
        success: false,
        message: "صيغة البريد الإلكتروني غير صالحة"
      });
    }

    // التحقق من طول كلمة المرور
    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: "كلمة المرور يجب أن تكون على الأقل 6 أحرف"
      });
    }

    // التحقق من طول اسم المستخدم
    if (username.length < 3) {
      return res.status(400).json({
        success: false,
        message: "اسم المستخدم يجب أن يكون على الأقل 3 أحرف"
      });
    }

    // التحقق من عدم وجود مستخدم بنفس اسم المستخدم أو البريد الإلكتروني
    const existingUser = await User.findOne({
      $or: [{ email: email.toLowerCase() }, { username }]
    });

    if (existingUser) {
      if (existingUser.email === email.toLowerCase()) {
        return res.status(400).json({
          success: false,
          message: "البريد الإلكتروني مسجل مسبقاً"
        });
      }
      if (existingUser.username === username) {
        return res.status(400).json({
          success: false,
          message: "اسم المستخدم مسجل مسبقاً"
        });
      }
    }

    // إنشاء المستخدم الجديد
    const userData = {
      username: username.trim(),
      email: email.toLowerCase().trim(),
      password,
      role: role || "branch",
      isActive: true
    };

    // إضافة branchName فقط إذا كان موجوداً (للمستخدمين من نوع فرع)
    if (branchName && branchName.trim()) {
      userData.branchName = branchName.trim();
    }

    const user = await User.create(userData);

    console.log('✅ تم إنشاء المستخدم بنجاح:', user.username);

    res.status(201).json({
      success: true,
      message: "تم إنشاء المستخدم بنجاح",
      user: user.toJSON(),
      token: generateToken(user._id)
    });

  } catch (err) {
    console.error('❌ خطأ في تسجيل المستخدم:', err);
    
    // معالجة أخطاء MongoDB
    if (err.code === 11000) {
      const field = Object.keys(err.keyValue)[0];
      const message = field === 'email' 
        ? 'البريد الإلكتروني مسجل مسبقاً' 
        : 'اسم المستخدم مسجل مسبقاً';
      
      return res.status(400).json({
        success: false,
        message
      });
    }

    // معالجة أخطاء التحقق من صحة البيانات
    if (err.name === 'ValidationError') {
      const messages = Object.values(err.errors).map(error => error.message);
      return res.status(400).json({
        success: false,
        message: messages.join(', ')
      });
    }

    res.status(500).json({
      success: false,
      message: err.message || "حدث خطأ في السيرفر"
    });
  }
};

// ✅ تسجيل الدخول
exports.loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;

    // التحقق من البيانات المطلوبة
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "البريد الإلكتروني وكلمة المرور مطلوبان"
      });
    }

    // البحث عن المستخدم
    const user = await User.findOne({ email: email.toLowerCase().trim() });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "البريد الإلكتروني أو كلمة المرور غير صحيحة"
      });
    }

    // التحقق من حالة الحساب
    if (!user.isActive) {
      return res.status(401).json({
        success: false,
        message: "الحساب معطل، يرجى التواصل مع المسؤول"
      });
    }

    // التحقق من كلمة المرور
    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: "البريد الإلكتروني أو كلمة المرور غير صحيحة"
      });
    }

    // تحديث آخر وقت دخول
    user.lastLogin = Date.now();
    await user.save();

    console.log('✅ تم تسجيل الدخول بنجاح:', user.username);

    res.json({
      success: true,
      message: "تم تسجيل الدخول بنجاح",
      user: user.toJSON(),
      token: generateToken(user._id)
    });

  } catch (err) {
    console.error('❌ خطأ في تسجيل الدخول:', err);
    res.status(500).json({
      success: false,
      message: err.message || "حدث خطأ في السيرفر"
    });
  }
};

// ✅ جلب جميع المستخدمين (للأدمن فقط)
exports.getUsers = async (req, res) => {
  try {
    console.log("👤 المستخدم الحالي:", req.user.role);
    
    const users = await User.find()
      .select("-password")
      .sort({ createdAt: -1 });

    console.log('📋 عدد المستخدمين:', users.length);

    res.json({
      success: true,
      count: users.length,
      users
    });

  } catch (err) {
    console.error('❌ خطأ في جلب المستخدمين:', err);
    res.status(500).json({
      success: false,
      message: err.message || "حدث خطأ في السيرفر"
    });
  }
};

// ✅ جلب مستخدم بواسطة ID
exports.getUserById = async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select("-password");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "المستخدم غير موجود"
      });
    }

    res.json({
      success: true,
      user
    });

  } catch (err) {
    console.error('❌ خطأ في جلب المستخدم:', err);
    res.status(500).json({
      success: false,
      message: err.message || "حدث خطأ في السيرفر"
    });
  }
};

// ✅ تحديث مستخدم
exports.updateUser = async (req, res) => {
  try {
    const { username, email, branchName, role, isActive } = req.body;

    // التحقق من وجود المستخدم
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "المستخدم غير موجود"
      });
    }

    // التحقق من عدم تكرار البريد الإلكتروني أو اسم المستخدم
    if (email && email !== user.email) {
      const existingEmail = await User.findOne({ email: email.toLowerCase() });
      if (existingEmail) {
        return res.status(400).json({
          success: false,
          message: "البريد الإلكتروني مسجل مسبقاً"
        });
      }
    }

    if (username && username !== user.username) {
      const existingUsername = await User.findOne({ username });
      if (existingUsername) {
        return res.status(400).json({
          success: false,
          message: "اسم المستخدم مسجل مسبقاً"
        });
      }
    }

    // تحديث البيانات
    const updateData = {};
    if (username) updateData.username = username.trim();
    if (email) updateData.email = email.toLowerCase().trim();
    if (branchName !== undefined) updateData.branchName = branchName?.trim();
    if (role) updateData.role = role;
    if (typeof isActive === 'boolean') updateData.isActive = isActive;

    const updatedUser = await User.findByIdAndUpdate(
      req.params.id,
      updateData,
      { new: true, runValidators: true }
    ).select("-password");

    console.log('✅ تم تحديث المستخدم بنجاح:', updatedUser.username);

    res.json({
      success: true,
      message: "تم تحديث المستخدم بنجاح",
      user: updatedUser
    });

  } catch (err) {
    console.error('❌ خطأ في تحديث المستخدم:', err);
    
    if (err.code === 11000) {
      return res.status(400).json({
        success: false,
        message: "البريد الإلكتروني أو اسم المستخدم مسجل مسبقاً"
      });
    }

    res.status(500).json({
      success: false,
      message: err.message || "حدث خطأ في السيرفر"
    });
  }
};

// ✅ حذف مستخدم
exports.deleteUser = async (req, res) => {
  try {
    const user = await User.findByIdAndDelete(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "المستخدم غير موجود"
      });
    }

    console.log('✅ تم حذف المستخدم بنجاح:', user.username);

    res.json({
      success: true,
      message: "تم حذف المستخدم بنجاح"
    });

  } catch (err) {
    console.error('❌ خطأ في حذف المستخدم:', err);
    res.status(500).json({
      success: false,
      message: err.message || "حدث خطأ في السيرفر"
    });
  }
};