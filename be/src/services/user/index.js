import bcrypt from "bcrypt";
import { User } from "../../models/user/index.js";
import { assert, publicUser } from "../../utils/errors.js";
import { pagination } from "../../utils/query.js";

export const userService = {
  async deactivate(user) {
    await User.updateOne({ _id: user.id }, { $set: { active: false } });
    return { deactivated: true };
  },
  async profile(user, data) {
    Object.assign(user, data);
    
    return publicUser(await user.save());
  },
  async password(user, oldPassword, password) {
    const fresh = await User.findById(user.id).select("+password");
    const comparePassword = await bcrypt.compare(oldPassword, fresh.password);
    assert(comparePassword, 401, "Invalid credentials");
    
    fresh.password = await bcrypt.hash(password, 12);
    await fresh.save();
    return { changed: true, note: "Previously issued tokens still expire normally" };
  },
  async users(query) {
    const { skip, limit } = pagination(query);
    return (await User.find().skip(skip).limit(limit)).map(publicUser);
  },
  async manageUser(actor, id, data) {
    assert(actor.id !== id, 409, "Use another admin to manage this account");
    const user = await User.findByIdAndUpdate(
      id,
      { $set: data },
      { new: true, runValidators: true },
    );
    assert(user, 404, "User missing");
    return publicUser(user);
  },
};
