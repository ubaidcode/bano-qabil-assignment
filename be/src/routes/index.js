import { Router } from "express";
import { authRoutes } from "./auth/index.js";
import { categoryRoutes } from "./category/index.js";
import { userRoutes } from "./user/index.js";
import { adRoutes } from "./ad/index.js";

import { favoriteRoutes } from "./favorite/index.js";

export function routes(dependencies) {
  const router = Router();
  
  router.use("/auth", authRoutes(dependencies));
  router.use("/users", userRoutes(dependencies));
  router.use("/category", categoryRoutes(dependencies));
  router.use("/ads", adRoutes(dependencies));
  
  router.use("/favorites", favoriteRoutes(dependencies));
  return router;
}
