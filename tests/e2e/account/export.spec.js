const { test, expect } = require("@playwright/test");
const { getPool, closePool, seedVampire } = require("../fixtures/seed");
const {
  seedUser,
  seedUserData,
  signTokens,
  api,
  removeUser,
} = require("../fixtures/users");

test.describe("GET /user/me/export", () => {
  let user;
  let other;
  test.afterEach(async () => {
    await removeUser(other);
    await removeUser(user);
    user = other = undefined;
  });
  test.afterAll(closePool);

  test("needs a login", async () => {
    expect((await api("GET", "/user/me/export")).status).toBe(401);
  });

  test("downloads everything we hold about the user, without secrets", async () => {
    user = await seedUser();
    const ids = await seedUserData(user);
    // Another user's data must not leak into this export.
    other = await seedUser();
    const otherVamp = await seedVampire({
      ownerId: other.id,
      charName: "E2E Other Vamp",
    });
    await getPool().query(
      "INSERT INTO favorites (game_id, sheet_id, favorited_by, createdAt, updatedAt) VALUES (1, ?, ?, NOW(), NOW())",
      [otherVamp, other.id]
    );
    const r = await api("GET", "/user/me/export", {
      cookies: signTokens(user),
    });

    expect(r.status).toBe(200);
    expect(r.headers["content-disposition"]).toContain(
      'attachment; filename="schrecknet-data.json"'
    );
    expect(r.headers["cache-control"]).toContain("no-store");

    const d = r.json;
    expect(d.exported_at).toBeTruthy();
    expect(d.account).toMatchObject({
      user_id: user.id,
      username: user.username,
      email: user.email,
      activated: 1,
    });
    expect(d.account.password).toBeUndefined();
    expect(d.account.token_version).toBeUndefined();
    expect(r.text).not.toContain(user.hash);

    expect(d.pending_registrations).toHaveLength(1);
    expect(d.pending_registrations[0].password).toBeUndefined();
    expect(d.vampires.map((c) => c.id)).toEqual([ids.vampireId]);
    expect(d.vampires.map((c) => c.id)).not.toContain(otherVamp);
    expect(d.garou.map((c) => c.id)).toEqual([ids.garouId]);
    expect(d.hunters.map((c) => c.id)).toEqual([ids.hunterId]);
    expect(d.favorites).toEqual([
      expect.objectContaining({ game_line: "vampire", sheet_id: 103 }),
    ]);
    expect(d.folders).toEqual([
      expect.objectContaining({
        folder_id: ids.folderId,
        folder_name: "E2E Folder",
        game_line: "vampire",
        characters: [{ char_id: ids.vampireId }],
      }),
    ]);
    expect(d.game_listings.map((g) => [g.game_id, g.active])).toEqual([
      [ids.gameId, 0],
    ]);
  });
});
