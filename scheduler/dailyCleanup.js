// نضيف ملف: backend/scheduler/dailyCleanup.js
const cron = require('node-cron');
const Consumption = require("../models/Consumption");

// تشغيل كل يوم في منتصف الليل (00:00)
cron.schedule('0 0 * * *', async () => {
  try {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    
    const result = await Consumption.deleteMany({
      date: { $lt: startOfToday }
    });

    console.log(`⏰ [تنظيف تلقائي] تم حذف ${result.deletedCount} سجل استهلاك قديم عند منتصف الليل`);
  } catch (err) {
    console.error('❌ خطأ في التنظيف التلقائي:', err);
  }
});

console.log('✅ تم تفعيل منظف استهلاك اليومي التلقائي (منتصف الليل)');