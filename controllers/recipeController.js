
const Recipe = require("../models/Recipe");
const Inventory = require("../models/Inventory");

// إنشاء وصفة جديدة (بدون خصم من المخزون)
exports.createRecipe = async (req, res) => {
  try {
    const { name, productionQuantity, productionUnit, description, prepTime, ingredients } = req.body;

    console.log('📥 البيانات المستلمة في recipeController:', JSON.stringify(req.body, null, 2));

    // التحقق من البيانات المطلوبة
    if (!name || !name.trim()) {
      return res.status(400).json({ message: "اسم الوصفة مطلوب" });
    }

    if (!productionQuantity || Number(productionQuantity) <= 0) {
      return res.status(400).json({ message: "كمية الإنتاج مطلوبة ويجب أن تكون أكبر من الصفر" });
    }

    if (!productionUnit || !productionUnit.trim()) {
      return res.status(400).json({ message: "وحدة الإنتاج مطلوبة" });
    }

    if (!Array.isArray(ingredients) || ingredients.length === 0) {
      return res.status(400).json({ message: "يجب إضافة مكونات على الأقل" });
    }

    let totalCost = 0;
    const detailedIngredients = [];

    // معالجة كل مكون (فقط حساب التكلفة بدون خصم)
    for (const ing of ingredients) {
      if (!ing.itemId) {
        return res.status(400).json({ message: "معرف المادة مطلوب لكل مكون" });
      }

      if (!ing.quantity || Number(ing.quantity) <= 0) {
        return res.status(400).json({ message: "كمية المكون مطلوبة ويجب أن تكون أكبر من الصفر" });
      }

      const item = await Inventory.findById(ing.itemId);
      if (!item) {
        return res.status(404).json({ message: `المادة غير موجودة: ${ing.itemId}` });
      }

      const quantity = Number(ing.quantity);
      const cost = (item.price || 0) * quantity;
      totalCost += cost;

      detailedIngredients.push({
        item: item._id,
        itemName: item.name,
        itemUnit: item.unit,
        itemPrice: item.price,
        quantity: quantity,
        note: ing.note || "",
        cost: cost,
      });
    }

    // التحقق من عدم وجود وصفة بنفس الاسم
    const existingRecipe = await Recipe.findOne({ name: name.trim() });
    if (existingRecipe) {
      return res.status(400).json({ message: "اسم الوصفة موجود بالفعل" });
    }

    // إنشاء الوصفة
    const recipe = await Recipe.create({
      name: name.trim(),
      productionQuantity: Number(productionQuantity),
      productionUnit: productionUnit.trim(),
      description: description ? description.trim() : "",
      prepTime: prepTime || "",
      ingredients: detailedIngredients,
      totalCost: totalCost,
    });

    // جلب الوصفة مع تفاصيل المكونات
    const populatedRecipe = await Recipe.findById(recipe._id).populate("ingredients.item");

    console.log('✅ تم إنشاء الوصفة بنجاح:', populatedRecipe.name);
    console.log('💡 ملاحظة: لم يتم خصم أي مواد من المخزون - سيتم الخصم عند تسجيل الإنتاج الفعلي');
    
    res.status(201).json(populatedRecipe);

  } catch (err) {
    console.error('❌ خطأ في إنشاء الوصفة:', err);
    res.status(500).json({ message: err.message });
  }
};

// جلب جميع الوصفات
exports.getRecipes = async (req, res) => {
  try {
    const recipes = await Recipe.find()
      .populate("ingredients.item")
      .sort({ createdAt: -1 });
    res.json(recipes);
  } catch (err) {
    console.error('❌ خطأ في جلب الوصفات:', err);
    res.status(500).json({ message: err.message });
  }
};

// جلب وصفة بواسطة ID
exports.getRecipeById = async (req, res) => {
  try {
    const recipe = await Recipe.findById(req.params.id).populate("ingredients.item");
    if (!recipe) {
      return res.status(404).json({ message: "الوصفة غير موجودة" });
    }
    res.json(recipe);
  } catch (err) {
    console.error('❌ خطأ في جلب الوصفة:', err);
    res.status(500).json({ message: err.message });
  }
};

// حذف وصفة
exports.deleteRecipe = async (req, res) => {
  try {
    const recipe = await Recipe.findByIdAndDelete(req.params.id);
    if (!recipe) {
      return res.status(404).json({ message: "الوصفة غير موجودة" });
    }
    res.json({ message: "تم حذف الوصفة بنجاح" });
  } catch (err) {
    console.error('❌ خطأ في حذف الوصفة:', err);
    res.status(500).json({ message: err.message });
  }
};