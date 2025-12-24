const mongoose = require('mongoose');
const User = require('../models/User');
const bcrypt = require('bcryptjs');
require('dotenv').config();

// بيانات المستخدمين الافتراضيين
const defaultUsers = [
  {
    username: 'admin',
    email: 'admin@halador.com',
    password: 'admin123',
    branchName: 'النظام الرئيسي',
    role: 'admin',
    isActive: true
  },
  {
    username: 'branch1',
    email: 'branch1@halador.com',
    password: 'branch123',
    branchName: 'فرع الرياض',
    role: 'branch',
    isActive: true
  },
  {
    username: 'branch2',
    email: 'branch2@halador.com',
    password: 'branch123',
    branchName: 'فرع جدة',
    role: 'branch',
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

      // إنشاء المستخدم
      const user = await User.create({
        ...userData,
        password: hashedPassword
      });

      console.log(`✅ تم إنشاء المستخدم: ${user.username} (${user.role})`);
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

// معالجة أوامر الـ CLI
const args = process.argv.slice(2);
if (args.includes('--admin-only')) {
  seedUsers([defaultUsers[0]]); // أدمن فقط
} else if (args.includes('--branches-only')) {
  seedUsers(defaultUsers.slice(1)); // فروع فقط
} else {
  seedUsers(); // جميع المستخدمين
}

module.exports = seedUsers;