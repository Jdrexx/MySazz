import assert from "node:assert/strict";
import test from "node:test";
import request from "supertest";
import { register, setup } from "./helper";

test("directory results retain an official source, category, and check date", async () => {
  const { app, db } = setup();
  try {
    const result = await request(app)
      .get("/api/resources/catalog")
      .query({ q: "food", category: "food" });
    assert.equal(result.status, 200);
    assert.deepEqual(
      result.body.resources.map((resource) => resource.id),
      ["food-assistance"],
    );
    const [food] = result.body.resources;
    assert.equal(food.sourceUrl, "https://www.usa.gov/food-help");
    assert.equal(food.sourceName, "USAGov");
    assert.match(food.lastChecked, /^\d{4}-\d{2}-\d{2}$/);
    const unmatched = await request(app)
      .get("/api/resources/catalog")
      .query({ q: "food", category: "employment" });
    assert.deepEqual(unmatched.body.resources, []);
    assert.equal(
      (
        await request(app)
          .get("/api/resources/catalog")
          .query({ category: "unknown" })
      ).status,
      400,
    );
  } finally {
    db.close();
  }
});

test("members submit corrections and moderators record a single private decision", async () => {
  const { app, db } = setup();
  try {
    const moderator = await register(app, "demo_review", "review@example.net");
    const member = await register(app, "demo_reader", "reader@example.net");
    const reviewerCookie = moderator.headers["set-cookie"];
    const memberCookie = member.headers["set-cookie"];
    const correction = {
      resourceId: "food-assistance",
      description: "The source appears to have renamed its assistance section.",
    };
    assert.equal(
      (await request(app).post("/api/resources/corrections").send(correction))
        .status,
      401,
    );
    const submit = await request(app)
      .post("/api/resources/corrections")
      .set("Cookie", memberCookie)
      .send(correction);
    assert.equal(submit.status, 201);
    assert.equal(submit.body.correction.status, "open");
    assert.equal(
      (
        await request(app)
          .post("/api/resources/corrections")
          .set("Cookie", memberCookie)
          .send({ ...correction, description: "  " })
      ).status,
      400,
    );
    const queue = "/api/admin/resource-corrections";
    assert.equal(
      (await request(app).get(queue).set("Cookie", memberCookie)).status,
      403,
    );
    const open = await request(app).get(queue).set("Cookie", reviewerCookie);
    assert.equal(open.status, 200);
    assert.equal(open.body.corrections.length, 1);
    assert.equal(
      open.body.corrections[0].resource.sourceUrl,
      "https://www.usa.gov/food-help",
    );
    const review = () =>
      request(app)
        .patch(`${queue}/${submit.body.correction.id}`)
        .set("Cookie", reviewerCookie)
        .send({
          status: "reviewed",
          note: "Checked the official page and recorded the update.",
        });
    const reviewed = await review();
    assert.equal(reviewed.status, 200);
    assert.equal(reviewed.body.correction.status, "reviewed");
    assert.ok(reviewed.body.correction.reviewed_at);
    assert.equal((await review()).status, 409);
    assert.doesNotMatch(
      (await request(app).get("/api/resources/catalog")).text,
      /renamed|recorded the update/,
    );

    const removed = await request(app)
      .delete("/api/me")
      .set("Cookie", memberCookie)
      .send({ password: "Password123!", confirmation: "DELETE" });
    assert.equal(removed.status, 200);
    const afterDelete = await request(app)
      .get(queue)
      .set("Cookie", reviewerCookie);
    assert.deepEqual(afterDelete.body.corrections, []);
  } finally {
    db.close();
  }
});
