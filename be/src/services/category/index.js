import mongoose from "mongoose";
import { Category } from "../../models/category/index.js";
import { assert } from "../../utils/errors.js";

export const categoryService = {
async categories(parent) {
    return Category.find({ active: true, ...(parent ? { parent } : {}) }).sort({ name: 1 }).limit(500);
  },
async createCategory(data) {
    let parent;
    if (data.parent) {
      parent = await Category.findOneAndUpdate(
        { _id: data.parent, active: true, parent: null },
        { $inc: { children: 1 } },
        { new: true },
      );
      assert(parent, 422, "Active top-level parent required");
    }
    try {
      return await Category.create({
        name: data.name,
        slug:
          data.slug ||
          data.name
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, ""),
        parent: data.parent || null,
      });
    } catch (error) {
      if (parent) await Category.updateOne({ _id: parent.id }, { $inc: { children: -1 } });
      throw error;
    }
  },
async editCategory(id, data) {
    const category = await Category.findByIdAndUpdate(
      id,
      { $set: data },
      { new: true, runValidators: true },
    );
    assert(category, 404, "Category missing");
    return category;
  },
async deleteCategory(id) {
    const category = await Category.findOneAndDelete({ _id: id, references: 0, children: 0 });
    assert(category, 409, "Category missing or still contains ads/children");
    if (category.parent)
      await Category.updateOne({ _id: category.parent }, { $inc: { children: -1 } });
    return { deleted: true };
  },
async manageCategory(id, data) {
  // 1. Validate category ID
  assert(
    mongoose.isObjectIdOrHexString(id),
    422,
    "Invalid category ID"
  );

  // 2. Validate active status
  assert(
    typeof data?.active === "boolean",
    422,
    "Active status must be true or false"
  );

  const { active } = data;

  // 3. Start transaction
  return mongoose.connection.transaction(async (session) => {

    // 4. Find category
    const category = await Category.findById(id)
      .session(session);

    assert(category, 404, "Category not found");

    const isParent = category.parent === null;

    // 5. Validate parent when activating a child
    if (!isParent && active) {
      const parent = await Category.findOneAndUpdate(
        {
          _id: category.parent,
          active: true,
          parent: null,
        },
        {
          $inc: { __v: 1 },
        },
        {
          new: true,
          session,
        }
      );

      assert(
        parent,
        409,
        "Parent category must be active before activating this category"
      );
    }

    // 6. Update selected category
    const updatedCategory = await Category.findByIdAndUpdate(
      id,
      {
        $set: { active },
        $inc: { __v: 1 },
      },
      {
        new: true,
        runValidators: true,
        session,
      }
    );

    assert(updatedCategory, 404, "Category not found");

    let updatedChildren = 0;

    // 7. Update all children if selected category is a parent
    if (isParent) {
      const result = await Category.updateMany(
        { parent: category._id },
        {
          $set: { active },
          $inc: { __v: 1 },
        },
        {
          session,
          runValidators: true,
        }
      );

      updatedChildren = result.matchedCount;
    }

    // 8. Return response
    return {
      message: `Category ${active ? "activated" : "deactivated"} successfully`,
      category: updatedCategory,
      updatedChildren,
    };
  });
},
};
