# Classified Ads REST API

Node.js, Express 5, MongoDB (Mongoose), JWT. Bano Qabil backend project.

**Deployment Status:** Not deployed yet (tested locally against MongoDB Atlas).

## Features
- Register and login with JWT (optional email OTP verification & resend via Brevo HTTPS API)
- Profile view, profile update, password change, and account deactivation
- Categories and subcategories management, plus user management (admin)
- Ad CRUD, lifecycle transitions (publish, sold, soft-delete), and optional Cloudinary image upload/delete
- Favorites (add, list, remove)
- Search, filter by category (including subcategories), price, condition and city, sorting, pagination
- Validation, centralized error handling, rate limiting, and protected routes

## Folder structure
```text
be/src/{config,controllers,middleware,models,routes,services,utils,validators}
be/scripts          admin promotion and API test (smoke.js)
postman_collection.json
```

## Setup (Node 22.9+)
```bash
cd be
npm install
cp .env.example .env   # fill in MONGO_URI, TEST_MONGO_URI, JWT_SECRET, OTP_SECRET, etc.
npm run dev
```

MongoDB must be a replica set (MongoDB Atlas is).

- **Optional image upload:** set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`.
- **Optional email OTP:** set `BREVO_API_KEY` and `MAIL_FROM` (verified sender in Brevo). Leaving `BREVO_API_KEY` empty disables email OTP so accounts are verified on signup.

Make an admin: register (and verify via OTP if `BREVO_API_KEY` is set), then run:
```bash
npm run admin -- you@example.com
```

Test (uses `TEST_MONGO_URI` — **drops** that database, so always use a separate database from `MONGO_URI`):
```bash
npm test
```

## Deploy on Render
New Web Service, root directory `be`, build `npm install`, start `npm start`.
Add environment variables: `MONGO_URI`, `JWT_SECRET`, `OTP_SECRET`, plus optional `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `BREVO_API_KEY`, and `MAIL_FROM` (do not set `TEST_MONGO_URI` on Render).
In MongoDB Atlas, allow Render to connect under Network Access.

## API
See [postman_collection.json](./postman_collection.json). Set the `baseUrl` variable and run the folders in order.
The admin requests need the admin account to be promoted first (`npm run admin -- <email>`).

> **Note:** Optional Cloudinary image upload/delete (`POST/DELETE /api/ads/:id/images`) and email OTP verification/resend (`POST /api/auth/verify`, `POST /api/auth/resend`) are skipped because Cloudinary and Brevo (`BREVO_API_KEY`) are not configured, so those requests are omitted from `postman_collection.json`. (In local `npm test`, `be/scripts/smoke.js` tests them using fake adapters.)
