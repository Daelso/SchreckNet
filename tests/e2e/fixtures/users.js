const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { request } = require("@playwright/test");
const { getPool, seedVampire, seedGarou, seedHunter } = require("./seed");
require("dotenv").config();

const API = "http://localhost:5000";
const PASSWORD = "TestPass123!";

// A fresh activated user with a unique name. Inserted directly so tests
// don't go through /user/register (email) or /user/login (rate limited).
async function seedUser({ tokenVersion = 0, userId } = {}) {
  const tag = `e2e${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`;
  const username = tag.slice(0, 15);
  const email = `${tag}@example.test`;
  const hash = await bcrypt.hash(PASSWORD, 4);
  const cols = userId ? "user_id, " : "";
  const vals = userId ? "?, " : "";
  const params = userId ? [userId] : [];
  const [result] = await getPool().query(
    `INSERT INTO users (${cols}username, email, password, terms_accepted, activated, token_version, createdAt, updatedAt)
     VALUES (${vals}?, ?, ?, 1, 1, ?, NOW(), NOW())`,
    [...params, username, email, hash, tokenVersion]
  );
  return {
    id: userId || result.insertId,
    username,
    email,
    password: PASSWORD,
    hash,
  };
}

// Signs tokens exactly like server/lib.js + the login route do.
// omitAccessTv mimics access tokens issued before this change.
function signTokens(
  user,
  { tv = 0, accessTv = tv, omitAccessTv = false } = {}
) {
  const base = {
    id: user.id,
    username: user.username,
    email: user.email,
    activated: 1,
  };
  const accessPayload = omitAccessTv ? base : { ...base, tv: accessTv };
  return {
    access: jwt.sign(accessPayload, process.env.ACCESS_TOKEN_SECRET, {
      expiresIn: "5m",
    }),
    refresh: jwt.sign({ ...base, tv }, process.env.REFRESH_TOKEN_SECRET, {
      expiresIn: "90d",
    }),
  };
}

// One request in a throwaway context, so no cookie jar leaks between calls.
// Accept must start with application/json: server.js mounts
// connect-history-api-fallback before the API, and it rewrites any GET that
// accepts */* (Playwright's default) to /index.html.
// cookies: { access?, refresh? }. Returns { status, text, json, setCookies, headers }.
async function api(method, path, { cookies = {}, data } = {}) {
  const ctx = await request.newContext({ baseURL: API });
  try {
    const cookie = Object.entries(cookies)
      .filter(([, v]) => v)
      .map(([k, v]) => `${k}=${v}`)
      .join("; ");
    const resp = await ctx.fetch(path, {
      method,
      headers: { accept: "application/json", ...(cookie ? { cookie } : {}) },
      data,
    });
    const text = await resp.text();
    let json;
    try {
      json = JSON.parse(text);
    } catch (e) {
      json = undefined;
    }
    const setCookies = resp
      .headersArray()
      .filter((h) => h.name.toLowerCase() === "set-cookie")
      .map((h) => h.value);
    return {
      status: resp.status(),
      text,
      json,
      setCookies,
      headers: resp.headers(),
    };
  } finally {
    await ctx.dispose();
  }
}

async function anyGameStyleId() {
  const [rows] = await getPool().query(
    "SELECT style_id FROM game_styles LIMIT 1"
  );
  return rows[0].style_id;
}

// Gives a user one of everything the account page promises to export/delete.
async function seedUserData(user) {
  const pool = getPool();
  const vampireId = await seedVampire({
    ownerId: user.id,
    charName: "E2E Acct Vamp",
  });
  const garouId = await seedGarou({
    ownerId: user.id,
    charName: "E2E Acct Garou",
  });
  const hunterId = await seedHunter({
    ownerId: user.id,
    charName: "E2E Acct Hunter",
  });
  await pool.query(
    "INSERT INTO favorites (game_id, sheet_id, favorited_by, createdAt, updatedAt) VALUES (1, 103, ?, NOW(), NOW())",
    [user.id]
  );
  const [folder] = await pool.query(
    "INSERT INTO char_folders (folder_name, game_line, owner, created_at, updated_at) VALUES ('E2E Folder', 1, ?, NOW(), NOW())",
    [user.id]
  );
  await pool.query(
    "INSERT INTO chars_in_folders (char_id, parent_folder, created_at, updated_at) VALUES (?, ?, NOW(), NOW())",
    [vampireId, folder.insertId]
  );
  const [game] = await pool.query(
    `INSERT INTO games (game_title, game_style, game_line, edition, minimum_players, maximum_players,
       description, created_by, updated_by, created_at, updated_at, active)
     VALUES ('E2E Listing', ?, 1, 1, 1, 5, 'e2e', ?, ?, NOW(), NOW(), 0)`,
    [await anyGameStyleId(), user.id, user.id]
  );
  await pool.query(
    `INSERT INTO pending_registrations (username, email, password, terms_accepted, expires_at, createdAt, updatedAt)
     VALUES (?, ?, ?, 1, DATE_ADD(NOW(), INTERVAL 1 DAY), NOW(), NOW())`,
    [user.username, user.email, user.hash]
  );
  return {
    vampireId,
    garouId,
    hunterId,
    folderId: folder.insertId,
    gameId: game.insertId,
  };
}

// Counts every row the spec says belongs to the user.
async function countUserRows(user) {
  const pool = getPool();
  const one = async (sql, params) => (await pool.query(sql, params))[0][0].n;
  return {
    users: await one("SELECT COUNT(*) n FROM users WHERE user_id = ?", [
      user.id,
    ]),
    pending: await one(
      "SELECT COUNT(*) n FROM pending_registrations WHERE email = ?",
      [user.email]
    ),
    vampires: await one(
      "SELECT COUNT(*) n FROM vampires WHERE created_by = ?",
      [user.id]
    ),
    garou: await one("SELECT COUNT(*) n FROM garou WHERE created_by = ?", [
      user.id,
    ]),
    hunters: await one("SELECT COUNT(*) n FROM hunters WHERE created_by = ?", [
      user.id,
    ]),
    favorites: await one(
      "SELECT COUNT(*) n FROM favorites WHERE favorited_by = ?",
      [user.id]
    ),
    folders: await one("SELECT COUNT(*) n FROM char_folders WHERE owner = ?", [
      user.id,
    ]),
    games: await one("SELECT COUNT(*) n FROM games WHERE created_by = ?", [
      user.id,
    ]),
  };
}

// afterEach safety net: removes whatever a test left behind for this user.
async function removeUser(user) {
  if (!user) return;
  const pool = getPool();
  await pool.query(
    "DELETE e FROM chars_in_folders e JOIN char_folders cf ON e.parent_folder = cf.folder_id WHERE cf.owner = ?",
    [user.id]
  );
  await pool.query("DELETE FROM char_folders WHERE owner = ?", [user.id]);
  await pool.query("DELETE FROM favorites WHERE favorited_by = ?", [user.id]);
  await pool.query("DELETE FROM games WHERE created_by = ?", [user.id]);
  for (const table of ["vampires", "garou", "hunters"]) {
    await pool.query(`DELETE FROM ${table} WHERE created_by = ?`, [user.id]);
  }
  await pool.query("DELETE FROM pending_registrations WHERE email = ?", [
    user.email,
  ]);
  await pool.query("DELETE FROM users WHERE user_id = ? AND email = ?", [
    user.id,
    user.email,
  ]);
}

module.exports = {
  API,
  seedUser,
  signTokens,
  api,
  seedUserData,
  countUserRows,
  removeUser,
};
