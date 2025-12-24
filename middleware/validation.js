import { body, param, query } from 'express-validator';

export const validateMaterial = [
  body('name').notEmpty().withMessage('اسم المادة مطلوب'),
  body('unit').notEmpty().withMessage('الوحدة مطلوبة'),
  body('price').isFloat({ min: 0 }).withMessage('السعر يجب أن يكون رقم موجب')
];

export const validateRecipe = [
  body('name').notEmpty().withMessage('اسم الوصفة مطلوب'),
  body('quantity').isInt({ min: 1 }).withMessage('الكمية يجب أن تكون رقم صحيح موجب'),
  body('unit').notEmpty().withMessage('وحدة الإنتاج مطلوبة'),
  body('preparationTime').isInt({ min: 1 }).withMessage('وقت التحضير يجب أن يكون رقم صحيح موجب'),
  body('ingredients').isArray({ min: 1 }).withMessage('يجب إضافة مكونات على الأقل')
];

export const validateConsumption = [
  body('materialId').isMongoId().withMessage('معرف المادة غير صالح'),
  body('quantity').isFloat({ min: 0.01 }).withMessage('الكمية يجب أن تكون رقم موجب'),
  body('purpose').notEmpty().withMessage('الغرض من الاستهلاك مطلوب')
];

export const validateProduction = [
  body('recipeId').isMongoId().withMessage('معرف الوصفة غير صالح'),
  body('actualProduction').isInt({ min: 1 }).withMessage('الإنتاج الفعلي يجب أن يكون رقم صحيح موجب')
];

export const validateOrder = [
  body('materialId').isMongoId().withMessage('معرف المادة غير صالح'),
  body('quantity').isInt({ min: 1 }).withMessage('الكمية يجب أن تكون رقم صحيح موجب'),
  body('priority').isIn(['urgent', 'important', 'normal', 'scheduled']).withMessage('أولوية غير صالحة'),
  body('status').isIn(['draft', 'sent', 'reviewing', 'approved', 'partial', 'rejected', 'preparing', 'ready', 'shipped', 'delivered', 'not_delivered']).withMessage('حالة غير صالحة')
];

export const validateInventory = [
  body('materialId').isMongoId().withMessage('معرف المادة غير صالح'),
  body('quantity').isInt({ min: 0 }).withMessage('الكمية يجب أن تكون رقم غير سالب')
];