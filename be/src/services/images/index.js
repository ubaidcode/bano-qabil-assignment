import { fileTypeFromBuffer } from "file-type";
import { Cleanup } from "../../models/index.js";
import { assert } from "../../utils/errors.js";
import { owned } from ".././ad/index.js";

export function imageService(images) {
  async function remove(publicId) {
    try {
      await images.destroy(publicId);
      await Cleanup.deleteOne({ publicId });
    } catch {
      await Cleanup.updateOne(
        { publicId },
        { $set: { lastError: "Provider cleanup failed" }, $inc: { attempts: 1 } },
        { upsert: true },
      );
    }
  }
  return {
    async add(user, id, files) {
      assert(files?.length > 0, 422, "Upload at least one image");
      const ad = await owned(id, user);
      assert(["draft", "pending", "published"].includes(ad.status), 409, "Ad is not editable");
      assert(ad.images.length + files.length <= 8, 422, "At most eight images per ad");
      for (const file of files) {
        const type = await fileTypeFromBuffer(file.buffer);
        assert(
          type &&
            ["image/jpeg", "image/png", "image/webp"].includes(type.mime) &&
            type.mime === file.mimetype,
          422,
          "Image bytes do not match allowed content",
        );
      }
      const uploaded = [];
      try {
        for (const file of files) uploaded.push(await images.upload(file.buffer));
        ad.images.push(...uploaded);
        await ad.save();
        return ad;
      } catch (error) {
        await Promise.all(uploaded.map((image) => remove(image.publicId)));
        throw error;
      }
    },
    async remove(user, id, publicId) {
      const ad = await owned(id, user);
      assert(["draft", "pending", "published"].includes(ad.status), 409, "Ad is not editable");
      assert(
        ad.images.some((image) => image.publicId === publicId),
        404,
        "Image missing",
      );
      ad.images = ad.images.filter((image) => image.publicId !== publicId);
      await ad.save();
      await remove(publicId);
      return ad;
    },
    async recover() {
      const jobs = await Cleanup.find().limit(100);
      for (const job of jobs) await remove(job.publicId);
      return { attempted: jobs.length };
    },
  };
}
