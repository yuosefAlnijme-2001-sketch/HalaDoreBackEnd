const express = require("express");
const router = express.Router();
const { login } = require("../controllers/authController");

// تسجيل الدخول (بدون كلمة سر)
router.post("/login", login);

module.exports = router;
