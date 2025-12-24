// middleware/authMiddleware.js
const jwt = require("jsonwebtoken");
const User = require("../models/User");

exports.protect = async (req, res, next) => {
  try {
    let token;

    if (req.headers.authorization && req.headers.authorization.startsWith("Bearer")) {
      token = req.headers.authorization.split(" ")[1];
    }

    if (!token) {
      return res.status(401).json({ 
        success: false, 
        message: "ليس لديك صلاحية للوصول، يرجى تسجيل الدخول" 
      });
    }

    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      
      req.user = await User.findById(decoded.userId).select("-password");
      
      if (!req.user) {
        return res.status(401).json({ 
          success: false, 
          message: "المستخدم غير موجود" 
        });
      }

      next();
    } catch (jwtError) {
      return res.status(401).json({ 
        success: false, 
        message: "التوكن غير صالح" 
      });
    }
  } catch (error) {
    console.error("❌ خطأ في middleware المصادقة:", error);
    return res.status(500).json({ 
      success: false, 
      message: "خطأ في الخادم" 
    });
  }
};

exports.adminOnly = (req, res, next) => {
  if (req.user && req.user.role === "admin") {
    next();
  } else {
    return res.status(403).json({ 
      success: false, 
      message: "صلاحية مسؤول مطلوبة للوصول إلى هذا المورد" 
    });
  }
};

// يمكنك استخدام authorize بدلاً من adminOnly إذا أردت
exports.authorize = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `دور ${req.user.role} ليس لديه صلاحية للوصول إلى هذا المورد`
      });
    }
    next();
  };
};