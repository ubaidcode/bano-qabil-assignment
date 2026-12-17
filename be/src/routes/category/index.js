import { Router } from "express";
import { respond } from "../../controllers/http.js";
import { authenticate, roles } from "../../middleware/auth.js";
import { categoryService } from "../../services/category/index.js";
import { query, body, id, onlyFields, validate } from "../../validators/index.js";

export function categoryRoutes(dependencies) {
const router = Router();
const auth = authenticate(dependencies.config);
const admin = roles("admin");

router.get(
    "/",
    validate([query("parent").optional().isMongoId()]),
    respond((req) => categoryService.categories(req.query.parent)),
  );
router.post(
    "/",
    auth,
    admin,
    validate([
      body("name").isString().trim().isLength({ min: 2, max: 80 }),
      body("parent").optional({ values: "null" }).isMongoId(),
      body("slug")
        .optional()
        .isString()
        .toLowerCase()
        .matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    ]),
    respond((req) => categoryService.createCategory(req.body), 201),
  );
router.patch(
    "/:id",
    auth,
    admin,
    validate([
      id(),
      body("name").optional().isString().trim().isLength({ min: 2, max: 80 }),
    ]),
    respond((req) =>
      categoryService.editCategory(
        req.params.id,
        Object.fromEntries(
          ["name"]
            .filter((key) => req.body[key] !== undefined)
            .map((key) => [key, req.body[key]]),
        ),
      ),
    ),
  );
  router.patch(
    "/:id/status",
    auth,
    admin,
    validate([
      id(),
      onlyFields("active"),
      body("active").custom((value) => typeof value === "boolean"),
    ]),
    respond((req) => categoryService.manageCategory(req.params.id, req.body)),
  );

router.delete(
    "/:id",
    auth,
    admin,
    validate([id()]),
    respond((req) => categoryService.deleteCategory(req.params.id)),
  );
return router;
}
