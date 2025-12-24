const mongoose = require('mongoose');
const User = require('../models/User');
const bcrypt = require('bcryptjs');
require('dotenv').config();

// بيانات متوافقة مع الهيكل الحالي في DB
const defaultUsers = [
  {
    username: 'admin',
    email: 'admin@halador.com',
    password: 'admin123',
    branchName: null, // أو "النظام الرئيسي"
    userType: 'main', // بدلاً من role
    isActive: true
  },
  {
    username: 'branch1',
    email: 'branch1@halador.com',
    password: 'branch123',
    branchName: 'فرع الرياض',
    userType: 'branch',
    isActive: true
  },
  {
    username: 'branch2',
    email: 'branch2@halador.com',
    password: 'branch123',
    branchName: 'فرع جدة',
    userType: 'branch',
    isActive: true
  }
];

const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/halador', {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log('✅ تم الاتصال بقاعدة البيانات');
  } catch (error) {
    console.error('❌ خطأ في الاتصال بقاعدة البيانات:', error);
    process.exit(1);
  }
};

const seedUsers = async (users = defaultUsers) => {
  try {
    await connectDB();

    // ⚠️ حذف جميع المستخدمين الحاليين أولاً (اختياري)
    // await User.deleteMany({});
    // console.log('🗑️  تم حذف جميع المستخدمين السابقين');

    let createdCount = 0;
    let skippedCount = 0;

    for (const userData of users) {
      // التحقق من عدم وجود مستخدم بنفس البريد أو اسم المستخدم
      const existingUser = await User.findOne({
        $or: [
          { email: userData.email },
          { username: userData.username }
        ]
      });

      if (existingUser) {
        console.log(`⚠️  تم تخطي المستخدم ${userData.username} (موجود مسبقاً)`);
        skippedCount++;
        continue;
      }

      // تشفير كلمة المرور
      const salt = await bcrypt.genSalt(12);
      const hashedPassword = await bcrypt.hash(userData.password, salt);

      // إنشاء المستخدم بالهيكل الصحيح
      const user = await User.create({
        username: userData.username,
        email: userData.email,
        password: hashedPassword,
        branchName: userData.branchName,
        userType: userData.userType, // استخدام userType بدلاً من role
        isActive: userData.isActive
      });

      console.log(`✅ تم إنشاء المستخدم: ${user.username} (${user.userType})`);
      createdCount++;
    }

    console.log('\n📊 ملخص العملية:');
    console.log(`   ✅ تم إنشاء: ${createdCount} مستخدم`);
    console.log(`   ⏭️  تم تخطي: ${skippedCount} مستخدم`);
    
    if (createdCount > 0) {
      console.log('\n💡 معلومات الدخول:');
      users.forEach(user => {
        console.log(`   👤 ${user.username} - 📧 ${user.email} - 🔑 ${user.password}`);
      });
    }

    process.exit(0);

  } catch (error) {
    console.error('❌ خطأ في إنشاء المستخدمين:', error);
    process.exit(1);
  }
};

// تشغيل السكريبت
seedUsers();