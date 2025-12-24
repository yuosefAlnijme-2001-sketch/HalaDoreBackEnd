
const express = require("express");
const router = express.Router();
const { 
  createRecipe, 
  getRecipes, 
  getRecipeById, 
  deleteRecipe 
} = require("../controllers/recipeController");

router.post("/", createRecipe);
router.get("/", getRecipes);
router.get("/:id", getRecipeById);
router.delete("/:id", deleteRecipe);

module.exports = router;