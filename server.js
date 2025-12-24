const express = require("express");
const dotenv = require("dotenv");
const cors = require("cors");
const connectDB = require("./config/database");
// import reportRoutes from './routes/reportRoutes';
dotenv.config();
const app = express();
app.use(express.json());
app.use(cors());

// اتصال بقاعدة البيانات
connectDB();

// الراوتر
require('./scheduler/dailyCleanup');
app.use("/api/auth", require("./routes/auth"));
app.use("/api/products", require("./routes/productRoutes"));
app.use("/api/raw-materials", require("./routes/rawMaterialRoutes"));
app.use("/api/consumptions", require("./routes/consumptionRoutes"));
app.use("/api/inventory", require("./routes/inventoryRoutes"));
app.use("/api/recipes", require("./routes/recipeRoutes"));
app.use("/api/production", require("./routes/productionRoutes"));
app.use("/api/orders", require("./routes/orderRoutes"));
app.use("/api/branch", require("./routes/branchInventoryRoutes"));
app.use('/api/reports', require("./routes/reportRoutes"));
app.use('/api/dashboard', require("./routes/dashboardRoutes"));
app.use('/api/branch-dashboard', require("./routes/branchDashboardRoutes"));
app.use('/api/branch-reports', require("./routes/branchReportRoutes"));
app.use('/api/users', require("./routes/users"));
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));
