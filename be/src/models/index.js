import mongoose from "mongoose";
export { Listing } from "./ad/index.js";
export { Category } from "./category/index.js";
export { User } from "./user/index.js";

const { Schema, model } = mongoose;
const ref = (name) => ({ type: Schema.Types.ObjectId, ref: name, required: true });
const favorite = new Schema({ user: ref("User"), listing: ref("Listing") }, { timestamps: true });
favorite.index({ user: 1, listing: 1 }, { unique: true });

const conversation = new Schema(
  { buyer: ref("User"), seller: ref("User"), listing: ref("Listing") },
  { timestamps: true },
);
conversation.index({ buyer: 1, listing: 1 }, { unique: true });

const message = new Schema(
  {
    conversation: ref("Conversation"),
    sender: ref("User"),
    text: { type: String, required: true, maxlength: 2000 },
  },
  { timestamps: true },
);
message.index({ conversation: 1, createdAt: -1 });

const report = new Schema(
  {
    reporter: ref("User"),
    listing: ref("Listing"),
    reason: { type: String, required: true, maxlength: 1000 },
    resolved: { type: Boolean, default: false },
  },
  { timestamps: true },
);
report.index({ reporter: 1, listing: 1 }, { unique: true });

const cleanup = new Schema(
  {
    publicId: { type: String, unique: true },
    attempts: { type: Number, default: 0 },
    lastError: String,
  },
  { timestamps: true },
);

export const Favorite = model("Favorite", favorite);
export const Conversation = model("Conversation", conversation);
export const Message = model("Message", message);
export const Report = model("Report", report);
export const Cleanup = model("Cleanup", cleanup);