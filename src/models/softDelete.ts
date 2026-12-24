import { Schema } from "mongoose";

/**
 * Adds `deletedAt` and hides soft-deleted documents from every query.
 * Pass `.setOptions({ withDeleted: true })` to include them (trash view / restore).
 */
export function softDelete(schema: Schema) {
  schema.add({ deletedAt: { type: Date, default: null, index: true } });
  const ops = ["find", "findOne", "findOneAndUpdate", "countDocuments", "updateOne", "updateMany", "distinct"] as const;
  for (const op of ops) {
    schema.pre(op, function () {
      // `this` is the Query
      const q = this as any;
      if (q.getOptions().withDeleted) return;
      if (q.getFilter().deletedAt === undefined) q.where({ deletedAt: null });
    });
  }
}

export const NOT_DELETED = { deletedAt: { $type: "null" } };
