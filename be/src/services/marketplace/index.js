import { Conversation, Favorite, Listing, Message, Report } from '../../models/index.js';
import { assert } from "../../utils/errors.js";
import { pagination } from "../../utils/query.js";

export async function participant(id, user) {
  const conversation = await Conversation.findOne({
    _id: id,
    $or: [{ buyer: user.id }, { seller: user.id }],
  });
  assert(conversation, 404, "Conversation unavailable");
  return conversation;
}
export const market = {
async favorite(user, id) {
    assert(
      await Listing.exists({ _id: id, status: "published", deleted: false }),
      404,
      "Ad unavailable",
    );
    return Favorite.findOneAndUpdate(
      { user: user.id, listing: id },
      { $setOnInsert: { user: user.id, listing: id } },
      { upsert: true, new: true },
    );
  },
async favorites(user, query) {
    const { skip, limit } = pagination(query);
    const records = await Favorite.find({ user: user.id })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate({ path: "listing", match: { status: "published", deleted: false } });
    return records.filter((record) => record.listing);
  },
async unfavorite(user, id) {
    await Favorite.deleteOne({ user: user.id, listing: id });
    return { removed: true };
  },
async openConversation(user, id) {
    const ad = await Listing.findOne({ _id: id, status: "published", deleted: false });
    assert(ad && String(ad.owner) !== user.id, 404, "Ad unavailable for conversation");
    return Conversation.findOneAndUpdate(
      { buyer: user.id, listing: id },
      { $setOnInsert: { buyer: user.id, seller: ad.owner, listing: id } },
      { upsert: true, new: true },
    );
  },
async conversations(user, query) {
    const { skip, limit } = pagination(query);
    return Conversation.find({ $or: [{ buyer: user.id }, { seller: user.id }] })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);
  },
async messages(user, id, query) {
    await participant(id, user);
    const { skip, limit } = pagination(query);
    return Message.find({ conversation: id }).sort({ createdAt: -1 }).skip(skip).limit(limit);
  },
async send(user, id, text) {
    await participant(id, user);
    return Message.create({ conversation: id, sender: user.id, text });
  },
async report(user, id, reason) {
    assert(
      await Listing.exists({ _id: id, status: "published", deleted: false }),
      404,
      "Ad unavailable",
    );
    return Report.create({ reporter: user.id, listing: id, reason });
  },
async reports(query) {
    const { skip, limit } = pagination(query);
    return Report.find({ resolved: false }).skip(skip).limit(limit);
  },
async resolve(id) {
    const report = await Report.findByIdAndUpdate(id, { resolved: true }, { new: true });
    assert(report, 404, "Report missing");
    return report;
  },
async pending(query) {
    const { skip, limit } = pagination(query);
    return Listing.find({ status: "pending", deleted: false }).skip(skip).limit(limit);
  },
async moderate(id, decision) {
    const ad = await Listing.findOneAndUpdate(
      { _id: id, status: "pending", deleted: false },
      { $set: { status: decision === "approve" ? "published" : "draft" }, $inc: { __v: 1 } },
      { new: true },
    );
    assert(ad, 409, "Ad is no longer pending");
    return ad;
  }
};