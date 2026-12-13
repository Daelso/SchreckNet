const { test, expect } = require("@playwright/test");
const { getPool, closePool, seedVampire } = require("../fixtures/seed");
const {
  seedUser,
  seedUserData,
  signTokens,
  api,
  countUserRows,
  removeUser,
} = require("../fixtures/users");

const zeroCounts = {
  users: 0,
  pending: 0,
  vampires: 0,
  garou: 0,
  hunters: 0,
  favorites: 0,
  folders: 0,
  games: 0,
};

test.describe("POST /user/me/delete", () => {
  let a;
  let b;
  test.afterEach(async () => {
    // Order doesn't matter; each user's rows are removed on their own.
    await removeUser(b);
    await removeUser(a);
    a = b = undefined;
  });
  test.afterAll(closePool);

  test("needs a login", async () => {
    const r = await api("POST", "/user/me/delete", {
      data: { password: "x", confirm: "DELETE" },
    });
    expect(r.status).toBe(401);
  });

  test("refuses without the DELETE confirmation", async () => {
    a = await seedUser();
    const r = await api("POST", "/user/me/delete", {
      cookies: signTokens(a),
      data: { password: a.password, confirm: "delete" },
    });
    expect(r.status).toBe(400);
    expect((await countUserRows(a)).users).toBe(1);
  });

  test("refuses a wrong password with 403, not a session error", async () => {
    a = await seedUser();
    const r = await api("POST", "/user/me/delete", {
      cookies: signTokens(a),
      data: { password: "wrong-password", confirm: "DELETE" },
    });
    expect(r.status).toBe(403);
    expect(r.text).toBe("Incorrect password.");
    expect((await countUserRows(a)).users).toBe(1);
  });

  test("deletes the account, its data and links to it, and nothing else", async () => {
    const pool = getPool();
    a = await seedUser();
    const ids = await seedUserData(a);
    // The "(3, vampireId) stays" row below assumes these differ.
    expect(ids.hunterId).not.toBe(ids.vampireId);
    expect(ids.garouId).not.toBe(ids.vampireId);

    // b favorites and files a's characters, and has unrelated data that must survive.
    b = await seedUser();
    const bVamp = await seedVampire({ ownerId: b.id, charName: "E2E B Vamp" });
    await pool.query(
      `INSERT INTO favorites (game_id, sheet_id, favorited_by, createdAt, updatedAt) VALUES
        (1, ?, ?, NOW(), NOW()),  -- a's vampire: goes
        (2, ?, ?, NOW(), NOW()),  -- a's garou: goes
        (3, ?, ?, NOW(), NOW()),  -- a hunter that shares the vampire's numeric id: stays
        (1, ?, ?, NOW(), NOW())   -- b's own vampire: stays`,
      [ids.vampireId, b.id, ids.garouId, b.id, ids.vampireId, b.id, bVamp, b.id]
    );
    const [folder] = await pool.query(
      "INSERT INTO char_folders (folder_name, game_line, owner, created_at, updated_at) VALUES ('B Folder', 2, ?, NOW(), NOW())",
      [b.id]
    );
    await pool.query(
      "INSERT INTO chars_in_folders (char_id, parent_folder, created_at, updated_at) VALUES (?, ?, NOW(), NOW())",
      [ids.garouId, folder.insertId]
    );

    // A vampire-line folder holding char id = a's garou id refers to a vampire, not a's garou: stays.
    const [folder2] = await pool.query(
      "INSERT INTO char_folders (folder_name, game_line, owner, created_at, updated_at) VALUES ('B Vamp Folder', 1, ?, NOW(), NOW())",
      [b.id]
    );
    await pool.query(
      "INSERT INTO chars_in_folders (char_id, parent_folder, created_at, updated_at) VALUES (?, ?, NOW(), NOW())",
      [ids.garouId, folder2.insertId]
    );

    const tokens = signTokens(a);
    const r = await api("POST", "/user/me/delete", {
      cookies: tokens,
      data: { password: a.password, confirm: "DELETE" },
    });
    expect(r.status).toBe(200);
    expect(r.setCookies.some((c) => /^access=;/.test(c))).toBe(true);
    expect(r.setCookies.some((c) => /^refresh=;/.test(c))).toBe(true);

    expect(await countUserRows(a)).toEqual(zeroCounts);

    const [bFavs] = await pool.query(
      "SELECT game_id, sheet_id FROM favorites WHERE favorited_by = ? ORDER BY game_id, sheet_id",
      [b.id]
    );
    expect(bFavs.map((f) => [f.game_id, f.sheet_id])).toEqual(
      [
        [1, bVamp],
        [3, ids.vampireId],
      ].sort((x, y) => x[0] - y[0] || x[1] - y[1])
    );
    const [[entries]] = await pool.query(
      "SELECT COUNT(*) n FROM chars_in_folders WHERE parent_folder = ?",
      [folder.insertId]
    );
    expect(entries.n).toBe(0);
    const [[kept]] = await pool.query(
      "SELECT COUNT(*) n FROM chars_in_folders WHERE parent_folder = ?",
      [folder2.insertId]
    );
    expect(kept.n).toBe(1);
    expect((await countUserRows(b)).folders).toBe(2);
    expect((await countUserRows(b)).vampires).toBe(1);

    // Every session a had is over.
    expect(
      (await api("GET", "/user/currentUser", { cookies: tokens })).status
    ).toBe(401);
    expect(
      (
        await api("GET", "/user/currentUser", {
          cookies: { refresh: tokens.refresh },
        })
      ).status
    ).toBe(401);
  });
});
