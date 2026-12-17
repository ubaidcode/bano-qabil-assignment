import mongoose from "mongoose";

const { Schema, model } = mongoose;

const categorySchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80,
    },

    slug: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    },

    active: {
      type: Boolean,
      default: true,
    },

    references: {
      type: Number,
      default: 0,
      min: 0,
    },

    children: {
      type: Number,
      default: 0,
      min: 0,
    },

    parent: {
      type: Schema.Types.ObjectId,
      ref: "Category",
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate names under the same parent
categorySchema.index(
  { name: 1, parent: 1 },
  { unique: true }
);

// Optimize finding child categories
categorySchema.index({ parent: 1 });

// Optimize active category queries
categorySchema.index({ active: 1, name: 1 });

export const Category = model("Category", categorySchema);