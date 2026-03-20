const express = require("express");
const router = express.Router();

const authRoutes = require("../features/auth/auth.routes");
// Add new features here as you build them:
// const postRoutes    = require("../features/posts/posts.routes");
// const productRoutes = require("../features/products/products.routes");

router.use("/auth",     authRoutes);
// router.use("/posts",    postRoutes);
// router.use("/products", productRoutes);

module.exports = router;
