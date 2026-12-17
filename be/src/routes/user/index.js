import { Router } from "express";
import { authenticate, roles } from "../../middleware/auth.js";
import { validate, id, pageRules, body } from "../../validators/index.js";
import { respond } from "../../controllers/http.js";
import { publicUser } from "../../utils/errors.js";
import { userService } from "../../services/user/index.js";

export function userRoutes(dependencies) {
  const router = Router();
  const auth = authenticate(dependencies.config);
  const admin = roles("admin");

  router.get("/me", auth, respond((req) => publicUser(req.user)));
  router.patch(
    "/me",
    auth,
    validate([
      body("name").isString().trim().isLength({ min: 2, max: 80 }),
      body("city").optional().isString().trim().isLength({ max: 80 }),
      body("phone").optional().matches(/^\+?[0-9 -]{7,20}$/),
    ]),
    respond((req) =>
      userService.profile(
        req.user,
        Object.fromEntries(
          ["name", "city", "phone"]
            .filter((key) => req.body[key] !== undefined)
            .map((key) => [key, req.body[key]]),
        ),
      ),
    ),
  );
  router.patch(
    "/me/password",
    auth,
    validate([
      body("oldPassword").isString(),
      body("password")
        .isString()
        .isLength({ min: 12, max: 72 })
        .custom((value) => Buffer.byteLength(value) <= 72),
    ]),
    respond((req) => userService.password(req.user, req.body.oldPassword, req.body.password)),
  );
  router.delete("/me", auth, respond((req) => userService.deactivate(req.user)));
  router.get("/", auth, admin, validate(pageRules), respond((req) => userService.users(req.query)));
  router.patch(
    "/:id",
    auth,
    admin,
    validate([id(), body("role").isIn(["user", "moderator", "admin"]), body("active").isBoolean()]),
    respond((req) =>
      userService.manageUser(req.user, req.params.id, {
        role: req.body.role,
        active: req.body.active,
      }),
    ),
  );

  return router;
}
