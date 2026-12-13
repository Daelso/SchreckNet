const { QueryTypes } = require("sequelize");
const { sequelize } = require("./database");

// Everything SchreckNet stores about one user lives in these tables. Export
// and delete both read this file, so they can't drift apart.
//
// favorites.game_id and char_folders.game_line share one mapping.
const GAME_LINES = [
  { id: 1, name: "vampire", table: "vampires" },
  { id: 2, name: "werewolf", table: "garou" },
  { id: 3, name: "hunter", table: "hunters" },
];
const lineName = (id) =>
  (GAME_LINES.find((l) => l.id === id) || {}).name || `unknown (${id})`;

const select = (sql, replacements) =>
  sequelize.query(sql, { replacements, type: QueryTypes.SELECT });

// Everything we hold about the user, ready to send as JSON. Never includes
// password hashes or token_version. Returns null if the user doesn't exist.
const collectUserData = async (userId) => {
  const [account] = await select(
    "SELECT user_id, username, email, terms_accepted, activated, createdAt, updatedAt FROM users WHERE user_id = ?",
    [userId]
  );
  if (!account) return null;

  const characters = {};
  for (const line of GAME_LINES) {
    characters[line.table] = await select(
      `SELECT * FROM ${line.table} WHERE created_by = ?`,
      [userId]
    );
  }

  const favorites = await select(
    "SELECT game_id, sheet_id, createdAt FROM favorites WHERE favorited_by = ?",
    [userId]
  );
  const folders = await select(
    "SELECT folder_id, folder_name, game_line, created_at, updated_at FROM char_folders WHERE owner = ?",
    [userId]
  );
  // Folders can hold other users' characters, so entries export ids only.
  const entries = folders.length
    ? await select(
        "SELECT parent_folder, char_id FROM chars_in_folders WHERE parent_folder IN (?)",
        [folders.map((f) => f.folder_id)]
      )
    : [];

  return {
    exported_at: new Date().toISOString(),
    account,
    pending_registrations: await select(
      "SELECT username, email, createdAt, expires_at FROM pending_registrations WHERE email = ?",
      [account.email]
    ),
    vampires: characters.vampires,
    garou: characters.garou,
    hunters: characters.hunters,
    favorites: favorites.map((f) => ({
      game_line: lineName(f.game_id),
      sheet_id: f.sheet_id,
      favorited_at: f.createdAt,
    })),
    folders: folders.map((f) => ({
      folder_id: f.folder_id,
      folder_name: f.folder_name,
      game_line: lineName(f.game_line),
      created_at: f.created_at,
      updated_at: f.updated_at,
      characters: entries
        .filter((e) => e.parent_folder === f.folder_id)
        .map((e) => ({ char_id: e.char_id })),
    })),
    // Includes listings the user "deleted" in the UI (active = 0).
    game_listings: await select("SELECT * FROM games WHERE created_by = ?", [
      userId,
    ]),
  };
};

// GDPR erasure: removes the user and everything tied to them in one
// transaction (all or nothing). Also removes other users' favorites and
// folder entries that point at this user's characters. Returns per-table
// counts for the log, or null if the user doesn't exist.
const deleteUserData = (userId) =>
  sequelize.transaction(async (transaction) => {
    const run = async (label, sql, replacements, counts) => {
      const [result] = await sequelize.query(sql, {
        replacements,
        transaction,
      });
      counts[label] = (counts[label] || 0) + result.affectedRows;
    };

    // Lock the row so concurrent writes to tables with a foreign key to users
    // (characters, favorites.favorited_by) wait, then fail once the user is
    // gone. char_folders.owner and games.created_by have no foreign key, so a
    // create racing this transaction could still leave an orphan. After the
    // commit the user's sessions are rejected, so that window is only the
    // transaction itself.
    const [user] = await sequelize.query(
      "SELECT email FROM users WHERE user_id = ? FOR UPDATE",
      {
        replacements: [userId],
        type: QueryTypes.SELECT,
        transaction,
      }
    );
    if (!user) return null;

    const counts = {};
    for (const line of GAME_LINES) {
      await run(
        "links_to_characters",
        `DELETE f FROM favorites f JOIN ${line.table} c ON f.sheet_id = c.id
         WHERE f.game_id = ? AND c.created_by = ?`,
        [line.id, userId],
        counts
      );
      await run(
        "links_to_characters",
        `DELETE e FROM chars_in_folders e
         JOIN char_folders cf ON e.parent_folder = cf.folder_id
         JOIN ${line.table} c ON e.char_id = c.id
         WHERE cf.game_line = ? AND c.created_by = ?`,
        [line.id, userId],
        counts
      );
    }
    await run(
      "folder_entries",
      "DELETE e FROM chars_in_folders e JOIN char_folders cf ON e.parent_folder = cf.folder_id WHERE cf.owner = ?",
      [userId],
      counts
    );
    await run(
      "folders",
      "DELETE FROM char_folders WHERE owner = ?",
      [userId],
      counts
    );
    await run(
      "favorites",
      "DELETE FROM favorites WHERE favorited_by = ?",
      [userId],
      counts
    );
    await run(
      "game_listings",
      "DELETE FROM games WHERE created_by = ?",
      [userId],
      counts
    );
    for (const line of GAME_LINES) {
      await run(
        line.table,
        `DELETE FROM ${line.table} WHERE created_by = ?`,
        [userId],
        counts
      );
    }
    await run(
      "pending_registrations",
      "DELETE FROM pending_registrations WHERE email = ?",
      [user.email],
      counts
    );
    await run("users", "DELETE FROM users WHERE user_id = ?", [userId], counts);
    return counts;
  });

module.exports = { GAME_LINES, collectUserData, deleteUserData };
