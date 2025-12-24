const errorHandler = (err, req, res, next) => {
  let error = { ...err };
  error.message = err.message;

  // خطأ في Mongoose - ObjectId غير صالح
  if (err.name === 'CastError') {
    const message = 'المعرف غير صالح';
    error = { message, statusCode: 400 };
  }

  // خطأ في Mongoose - تكرار المفتاح
  if (err.code === 11000) {
    const message = 'هذا العنصر موجود مسبقاً في النظام';
    error = { message, statusCode: 400 };
  }

  // خطأ في Mongoose - التحقق من الصحة
  if (err.name === 'ValidationError') {
    const message = Object.values(err.errors).map(val => val.message).join(', ');
    error = { message, statusCode: 400 };
  }

  res.status(error.statusCode || 500).json({
    success: false,
    message: error.message || 'خطأ في الخادم'
  });
};

export default errorHandler;