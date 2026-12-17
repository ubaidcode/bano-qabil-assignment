import { Router } from "express";
import multer from "multer";
import { respond } from "../../controllers/http.js";
import { authenticate } from "../../middleware/auth.js";
import { adService } from "../../services/ad/index.js";
import { imageService } from "../../services/images/index.js";
import {
    body,
    id,
    listingRules,
    makeListingRules,
    pageRules,
    validate,
} from "../../validators/index.js";

const pickAd = (body) =>
  Object.fromEntries(
    ["title", "description", "price", "city", "category", "condition"]
      .filter((key) => body[key] !== undefined)
      .map((key) => [key, body[key]]),
  );

export function adRoutes(dependencies) {
const router = Router();
const auth = authenticate(dependencies.config);
const image = imageService(dependencies.images);
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 ** 2, files: 5, fields: 0 },
  });
router.get(
    "/mine",
    auth,
    validate(pageRules),
    respond((req) => adService.mine(req.user, req.query)),
  );
router.get(
    "/",
    validate(pageRules),
    respond((req) => adService.ads(req.query)),
  );
router.post(
    "/",
    auth,
    validate(listingRules),
    respond((req) => adService.createAd(req.user, pickAd(req.body)), 201),
  );
router.get(
    "/:id",
    validate([id()]),
    (req, res, next) => (req.headers.authorization ? auth(req, res, next) : next()),
    respond((req) => adService.ad(req.params.id, req.user)),
  );
router.patch(
    "/:id",
    auth,
    validate([id(), ...makeListingRules(true)]),
    respond((req) => adService.editAd(req.user, req.params.id, pickAd(req.body))),
  );
for (const action of ["publish", "sold", "delete"])
    router.post(
      `/:id/${action}`,
      auth,
      validate([id()]),
      respond((req) => adService.transition(req.user, req.params.id, action)),
    );
router.post(
    "/:id/images",
    auth,
    validate([id()]),
    upload.array("images", 5),
    respond((req) => image.add(req.user, req.params.id, req.files), 201),
  );
router.delete(
    "/:id/images",
    auth,
    validate([id(), body("publicId").isString().isLength({ max: 250 })]),
    respond((req) => image.remove(req.user, req.params.id, req.body.publicId)),
  );

router.delete(
    "/:id",
    auth,
    validate([id()]),
    respond((req) => adService.transition(req.user, req.params.id, "delete")),
  );

return router;
}