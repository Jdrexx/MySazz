import express from "express";
import { z } from "zod";
import type { createDatabase } from "../../lib/database";
import { adminRequired, memberRequired } from "../../lib/http";
import { catalogQuerySchema, findResource, searchCatalog } from "./catalog";

const submitSchema = z.object({
  resourceId: z.string().min(1).max(60),
  description: z.string().trim().min(10).max(500),
});

const reviewSchema = z.object({
  status: z.enum(["reviewed", "dismissed"]),
  note: z.string().trim().min(5).max(500),
});

export function createResourcesRouter({
  db,
}: {
  db: ReturnType<typeof createDatabase>;
}) {
  const router = express.Router();
  const reviewPath = "/admin/resource-corrections";

  router.get("/resources/catalog", (req, res) => {
    const parsed = catalogQuerySchema.safeParse(req.query);
    if (!parsed.success)
      return res.status(400).json({ error: "Invalid resource search filters" });
    res.json({ resources: searchCatalog(parsed.data) });
  });

  router.post("/resources/corrections", memberRequired, async (req, res) => {
    const parsed = submitSchema.safeParse(req.body);
    if (!parsed.success) {
      return res
        .status(400)
        .json({ error: "Describe the correction in 10–500 characters." });
    }
    if (!findResource(parsed.data.resourceId))
      return res.status(404).json({ error: "Resource not found" });
    const correction = await db.get(
      `INSERT INTO resource_corrections (resource_id, submitter_id, description)
       VALUES (?, ?, ?) RETURNING id, status, created_at`,
      parsed.data.resourceId,
      req.user!.id,
      parsed.data.description,
    );
    res.status(201).json({ correction });
  });

  router.get(reviewPath, memberRequired, adminRequired, async (_req, res) => {
    const rows = await db.all(
      `SELECT id, resource_id, description, status, created_at, reviewed_at, review_note
       FROM resource_corrections
       ORDER BY CASE WHEN status = 'open' THEN 0 ELSE 1 END, id DESC LIMIT 100`,
    );
    res.set("Cache-Control", "no-store").json({
      corrections: rows.map((row) => ({
        ...row,
        resource: findResource(row.resource_id) ?? null,
      })),
    });
  });

  router.patch(
    `${reviewPath}/:id`,
    memberRequired,
    adminRequired,
    async (req, res) => {
      const id = z.coerce.number().int().positive().safeParse(req.params.id);
      const parsed = reviewSchema.safeParse(req.body);
      if (!id.success)
        return res.status(400).json({ error: "Invalid correction ID" });
      if (!parsed.success) {
        return res
          .status(400)
          .json({ error: "Enter a review note of 5–500 characters." });
      }
      const correction = await db.get(
        `UPDATE resource_corrections
       SET status = ?, review_note = ?, reviewer_id = ?, reviewed_at = CURRENT_TIMESTAMP
       WHERE id = ? AND status = 'open' RETURNING id, status, reviewed_at`,
        parsed.data.status,
        parsed.data.note,
        req.user!.id,
        id.data,
      );
      if (!correction) {
        const exists = await db.get(
          "SELECT id FROM resource_corrections WHERE id = ?",
          id.data,
        );
        return exists
          ? res
              .status(409)
              .json({ error: "A decision has already been recorded" })
          : res.status(404).json({ error: "Correction not found" });
      }
      res.json({ correction });
    },
  );

  return router;
}
