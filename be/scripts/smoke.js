// Runs the whole API flow against TEST_MONGO_URI and writes the Postman collection.
import assert from "node:assert";
import { writeFileSync } from "node:fs";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { User } from "../src/models/index.js";

await mongoose.connect(process.env.TEST_MONGO_URI);
await mongoose.connection.dropDatabase();
await Promise.all(Object.values(mongoose.models).map((m) => m.init()));

let now = Date.now();
let lastOtp = "";
let imgSeq = 0;

const fakeDeps = {
  config: { jwtSecret: "j".repeat(32), otpSecret: "o".repeat(32) },
  verifyEmail: true,
  clock: () => new Date(now),
  email: {
    send: async (_to, code) => {
      lastOtp = code;
    },
  },
  images: {
    upload: async () => {
      const publicId = `classifieds/smoke-${++imgSeq}`;
      return {
        publicId,
        url: `https://res.cloudinary.com/demo/image/upload/${publicId}.png`,
      };
    },
    destroy: async () => ({ result: "ok" }),
  },
};

const server = createApp(fakeDeps).listen(0);
const items = {};
const vars = {};
const fill = (s) => s.replace(/{{(\w+)}}/g, (_, k) => vars[k]);

// Minimal valid 1x1 PNG bytes so file-type magic byte validation passes.
const samplePng = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);

async function call(folder, name, method, path, { body, form, auth, status = 200, save } = {}) {
  const raw = body && JSON.stringify(body);
  const header = [
    ...(raw ? [{ key: "Content-Type", value: "application/json" }] : []),
    ...(auth ? [{ key: "Authorization", value: `Bearer {{${auth}}}` }] : []),
  ];
  const fetchHeaders = Object.fromEntries(header.map((h) => [h.key, fill(h.value)]));
  const fetchBody = form ? form() : raw && fill(raw);

  const res = await fetch(`http://localhost:${server.address().port}${path && fill(path)}`, {
    method,
    headers: fetchHeaders,
    body: fetchBody,
  });
  const json = await res.json();
  assert.equal(res.status, status, `${name}: ${res.status} ${JSON.stringify(json)}`);
  if (save) vars[save[0]] = save[1](json.data);

  const request = {
    method,
    header,
    url: `{{baseUrl}}${path}`,
    ...(raw && { body: { mode: "raw", raw } }),
    ...(form && {
      body: {
        mode: "formdata",
        formdata: [{ key: "images", type: "file", src: [] }],
      },
    }),
  };
  const event = save && [
    {
      listen: "test",
      script: {
        exec: [
          `if (pm.response.code < 300) pm.collectionVariables.set("${save[0]}", (${save[1]})(pm.response.json().data));`,
        ],
      },
    },
  ];
  const example = json.data?.token ? { data: { ...json.data, token: "<jwt>" } } : json;
  (items[folder] ??= []).push({
    name,
    request,
    event,
    response: [
      {
        name: "Example",
        originalRequest: request,
        code: res.status,
        status: res.statusText,
        _postman_previewlanguage: "json",
        body: JSON.stringify(example, null, 2),
      },
    ],
  });
}

const password = "Password12345";
const newPassword = "NewPassword12345";
const user = { email: "seller@example.com", password };
const token = ["token", (d) => d.token];
const admin = ["adminToken", (d) => d.token];
const newId = (k) => [k, (d) => d._id];

await call("Auth", "Health", "GET", "/health");
await call("Auth", "Register", "POST", "/api/auth/signup", {
  body: { name: "Ali Seller", ...user },
  status: 201,
  save: ["userId", (d) => d.id],
});
now += 61_000;
await call("Auth", "Resend OTP", "POST", "/api/auth/resend", {
  body: { email: user.email },
});
await call("Auth", "Verify OTP", "POST", "/api/auth/verify", {
  body: { email: user.email, code: lastOtp },
});
await call("Auth", "Login", "POST", "/api/auth/login", { body: user, save: token });

await call("Users", "My profile", "GET", "/api/users/me", { auth: "token" });
await call("Users", "Update profile", "PATCH", "/api/users/me", {
  auth: "token",
  body: { name: "Ali Khan", city: "Karachi", phone: "03001234567" },
});
await call("Users", "Change password", "PATCH", "/api/users/me/password", {
  auth: "token",
  body: { oldPassword: password, password: newPassword },
});
await call("Auth", "Login with new password", "POST", "/api/auth/login", {
  body: { email: user.email, password: newPassword },
  save: token,
});

await call("Auth", "Register admin", "POST", "/api/auth/signup", {
  body: { name: "Admin User", email: "admin@example.com", password },
  status: 201,
});
await User.updateOne({ email: "admin@example.com" }, { role: "admin", verified: true });
await call("Auth", "Login admin", "POST", "/api/auth/login", {
  body: { email: "admin@example.com", password },
  save: admin,
});

const a = { auth: "adminToken" };
await call("Users", "List users (admin)", "GET", "/api/users?page=1&limit=10", a);
await call("Users", "Manage user (admin)", "PATCH", "/api/users/{{userId}}", {
  ...a,
  body: { role: "moderator", active: true },
});
await call("Users", "Restore user role (admin)", "PATCH", "/api/users/{{userId}}", {
  ...a,
  body: { role: "user", active: true },
});

await call("Categories", "Create category (admin)", "POST", "/api/category", {
  ...a,
  body: { name: "Electronics" },
  status: 201,
  save: newId("categoryId"),
});
await call("Categories", "Create subcategory (admin)", "POST", "/api/category", {
  ...a,
  body: { name: "Mobiles", parent: "{{categoryId}}" },
  status: 201,
  save: newId("subcategoryId"),
});
await call("Categories", "List categories", "GET", "/api/category");
await call("Categories", "List subcategories", "GET", "/api/category?parent={{categoryId}}");
await call("Categories", "Rename (admin)", "PATCH", "/api/category/{{subcategoryId}}", {
  ...a,
  body: { name: "Mobile Phones" },
});
await call("Categories", "Set status (admin)", "PATCH", "/api/category/{{subcategoryId}}/status", {
  ...a,
  body: { active: true },
});

const t = { auth: "token" };
const ad = {
  title: "Used iPhone 13",
  description: "Good condition, 128GB, with box and charger.",
  price: 95000,
  city: "Karachi",
  category: "{{subcategoryId}}",
};
await call("Ads", "Create ad", "POST", "/api/ads", {
  ...t,
  body: ad,
  status: 201,
  save: newId("adId"),
});
await call("Ads", "Upload ad image", "POST", "/api/ads/{{adId}}/images", {
  ...t,
  status: 201,
  form: () => {
    const fd = new FormData();
    fd.append("images", new Blob([samplePng], { type: "image/png" }), "sample.png");
    return fd;
  },
  save: ["imagePublicId", (d) => d.images[0].publicId],
});
await call("Ads", "Delete ad image", "DELETE", "/api/ads/{{adId}}/images", {
  ...t,
  body: { publicId: "{{imagePublicId}}" },
});
await call("Ads", "Publish ad", "POST", "/api/ads/{{adId}}/publish", t);
await call("Ads", "Get ad", "GET", "/api/ads/{{adId}}");
await call("Ads", "Update ad", "PATCH", "/api/ads/{{adId}}", {
  ...t,
  body: { price: 90000 },
});
await call("Ads", "My ads", "GET", "/api/ads/mine", t);

await call("Search", "All ads, paginated", "GET", "/api/ads?page=1&limit=10");
await call(
  "Search",
  "Search and filter",
  "GET",
  "/api/ads?q=iphone&category={{categoryId}}&city=karachi&minPrice=1000&maxPrice=100000&sort=price-asc",
);

await call("Favorites", "Add favorite", "POST", "/api/favorites/{{adId}}", {
  ...t,
  status: 201,
});
await call("Favorites", "View favorites", "GET", "/api/favorites", t);
await call("Favorites", "Remove favorite", "DELETE", "/api/favorites/{{adId}}", t);

await call("Errors", "Protected route without token", "GET", "/api/users/me", { status: 401 });
await call("Errors", "Validation error", "POST", "/api/ads", {
  ...t,
  body: { title: "x" },
  status: 422,
});
await call("Errors", "Normal user cannot manage categories", "POST", "/api/category", {
  ...t,
  body: { name: "Cars" },
  status: 403,
});

await call("Ads", "Mark ad as sold", "POST", "/api/ads/{{adId}}/sold", t);
await call("Ads", "Delete ad (DELETE)", "DELETE", "/api/ads/{{adId}}", t);

await call("Ads", "Create second ad for POST delete", "POST", "/api/ads", {
  ...t,
  body: {
    title: "Samsung Galaxy S23",
    description: "PTA approved, mint condition with original box.",
    price: 145000,
    city: "Lahore",
    category: "{{subcategoryId}}",
  },
  status: 201,
  save: newId("ad2Id"),
});
await call("Ads", "Delete ad (POST)", "POST", "/api/ads/{{ad2Id}}/delete", t);

await call("Categories", "Delete subcategory (admin)", "DELETE", "/api/category/{{subcategoryId}}", a);
await call("Categories", "Delete category (admin)", "DELETE", "/api/category/{{categoryId}}", a);

await call("Users", "Deactivate my account", "DELETE", "/api/users/me", t);

writeFileSync(
  new URL("../../postman_collection.json", import.meta.url),
  JSON.stringify(
    {
      info: {
        name: "Classified Ads API",
        schema: "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
      },
      variable: [
        "baseUrl",
        "token",
        "adminToken",
        "userId",
        "categoryId",
        "subcategoryId",
        "adId",
        "ad2Id",
        "imagePublicId",
      ].map((key) => ({ key, value: key === "baseUrl" ? "https://YOUR-APP.onrender.com" : "" })),
      item: Object.entries(items).map(([name, item]) => ({ name, item })),
    },
    null,
    2,
  ),
);

console.log("All requests passed:", Object.values(items).flat().length);
server.close();
await mongoose.disconnect();
