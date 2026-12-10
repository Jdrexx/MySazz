import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import request from "supertest";
import { seedDemo } from "../scripts/demo-seed";
import { setup } from "./helper";

test("demo seed creates fictional consent, connection, moderation, and deletion scenarios", async () => {
  const { app, db } = setup();
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address === "object");
  const password = "DemoFixtureOnly-123";
  try {
    await seedDemo(`http://127.0.0.1:${address.port}`, password);

    const login = (email: string) =>
      request(app).post("/api/auth/login").send({ email, password });
    const sam = await login("sam@example.test");
    assert.equal(sam.status, 200);
    assert.equal(sam.body.user.onboarding_complete, true);
    const samCookie = sam.headers["set-cookie"];
    const exported = await request(app)
      .get("/api/me/export")
      .set("Cookie", samCookie);
    assert.ok(exported.body.consents.some((item) => item.document_version));
    const connections = await request(app)
      .get("/api/connections")
      .set("Cookie", samCookie);
    assert.deepEqual(
      connections.body.accepted.map((item) => item.member.username),
      ["riley_demo"],
    );

    const moderator = await login("moderator@example.test");
    assert.equal(moderator.body.user.is_admin, true);
    const reviewerCookie = moderator.headers["set-cookie"];
    const queue = await request(app)
      .get("/api/admin/reports")
      .set("Cookie", reviewerCookie);
    assert.equal(queue.body.reports[0].status, "open");
    const report = await request(app)
      .post(`/api/admin/reports/${queue.body.reports[0].id}/resolve`)
      .set("Cookie", reviewerCookie);
    assert.equal(report.body.status, "resolved");
    const corrections = await request(app)
      .get("/api/admin/resource-corrections")
      .set("Cookie", reviewerCookie);
    assert.equal(
      corrections.body.corrections[0].resource_id,
      "food-assistance",
    );

    const taylor = await login("taylor@example.test");
    const deleted = await request(app)
      .delete("/api/me")
      .set("Cookie", taylor.headers["set-cookie"])
      .send({ password, confirmation: "DELETE" });
    assert.equal(deleted.status, 200);
    assert.equal((await login("taylor@example.test")).status, 401);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
    db.close();
  }
});
