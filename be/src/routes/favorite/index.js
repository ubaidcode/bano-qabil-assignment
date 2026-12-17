import { Router } from "express";
import { authenticate } from "../../middleware/auth.js";
import { respond } from "../../controllers/http.js";
import { market } from "../../services/marketplace/index.js";
import { id, pageRules, validate } from "../../validators/index.js";

export function favoriteRoutes({ config }) {
  const router = Router();
  router.use(authenticate(config));
  router.get("/", validate(pageRules), respond((req) => market.favorites(req.user, req.query)));
  router.post("/:id", validate([id()]), respond((req) => market.favorite(req.user, req.params.id), 201));
  router.delete("/:id", validate([id()]), respond((req) => market.unfavorite(req.user, req.params.id)));
  return router;
}
