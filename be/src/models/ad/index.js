import mongoose from "mongoose";

const { Schema, model } = mongoose;
const ref = (name) => ({ type: Schema.Types.ObjectId, ref: name, required: true });

const adSchema = new Schema(
  {
    owner: ref("User"),
    category: ref("Category"),
    title: { type: String, required: true, minlength: 5, maxlength: 100 },
    description: { type: String, required: true, minlength: 20, maxlength: 3000 },
    price: { type: Number, min: 1, required: true },
    city: { type: String, required: true, maxlength: 80 },
    status: {
      type: String,
      enum: ["draft", "pending", "published", "rejected", "sold", "archived"],
      default: "draft",
    },
    condition: { type: String, enum: ["new", "used"], default: "used" },
    deleted: { type: Boolean, default: false },
    images: [{ publicId: String, url: String }],
  },
  { timestamps: true, optimisticConcurrency: true },
);

adSchema.index({ status: 1, deleted: 1, createdAt: -1 });

// Keep the established model and collection name for database compatibility.
export const Listing = model("Listing", adSchema);
