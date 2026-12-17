import mongoose from "mongoose";
import { loadEnv } from "../src/config/env.js";
import { User } from "../src/models/user/index.js";

const email = process.argv[2];

if (!email) throw new Error("Usage: npm run admin -- verified-user@example.test");

await mongoose.connect(loadEnv().mongoUri);

const result = await User.updateOne({ email, verified: true }, { $set: { role: "admin" } });

console.log({ promoted: result.modifiedCount });

await mongoose.disconnect();