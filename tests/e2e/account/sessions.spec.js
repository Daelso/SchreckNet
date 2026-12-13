const { test, expect } = require("@playwright/test");
const jwt = require("jsonwebtoken");
const { getPool, closePool } = require("../fixtures/seed");
const { seedUser, signTokens, api, removeUser } = require("../fixtures/users");

test.describe("session tokens are checked against the users table", () => {
  let users = [];
  const track = (u) => (users.push(u), u);

  test.afterEach(async () => {
    for (const u of users.reverse()) await removeUser(u);
    users = [];
  });
  test.afterAll(closePool);

  test("access token of a deleted user is rejected", async () => {
    const a = track(await seedUser());
    const { access } = signTokens(a);
    await removeUser(a);
    const r = await api("GET", "/user/currentUser", { cookies: { access } });
    expect(r.status).toBe(401);
  });

  test("tokens of a deleted user don't work for a new user given the same id", async () => {
    const a = track(await seedUser());
    const tokens = signTokens(a);
    await removeUser(a);
    track(await seedUser({ userId: a.id }));
    expect(
      (
        await api("GET", "/user/currentUser", {
          cookies: { refresh: tokens.refresh },
        })
      ).status
    ).toBe(401);
    expect(
      (
        await api("GET", "/user/currentUser", {
          cookies: { access: tokens.access },
        })
      ).status
    ).toBe(401);
  });

  test("access token from before a password reset is rejected", async () => {
    const d = track(await seedUser({ tokenVersion: 1 }));
    const { access } = signTokens(d, { tv: 0 });
    const r = await api("GET", "/user/currentUser", { cookies: { access } });
    expect(r.status).toBe(401);
  });

  test("current access token after a password reset works without reissuing", async () => {
    const d = track(await seedUser({ tokenVersion: 1 }));
    const tokens = signTokens(d, { tv: 1 });
    for (let i = 0; i < 3; i++) {
      const r = await api("GET", "/user/currentUser", { cookies: tokens });
      expect(r.status).toBe(200);
      expect(r.setCookies.some((c) => c.startsWith("access="))).toBe(false);
    }
  });

  test("access token issued before tv existed still works for version 0", async () => {
    const u = track(await seedUser());
    const { access } = signTokens(u, { omitAccessTv: true });
    const r = await api("GET", "/user/currentUser", { cookies: { access } });
    expect(r.status).toBe(200);
    expect(r.json.id).toBe(u.id);
  });

  test("login puts token_version into the access token", async () => {
    const u = track(await seedUser({ tokenVersion: 2 }));
    const r = await api("POST", "/user/login", {
      data: { email: u.email, password: u.password },
    });
    expect(r.status).toBe(200);
    const cookie = r.setCookies.find((c) => c.startsWith("access="));
    const token = cookie.split(";")[0].slice("access=".length);
    expect(jwt.decode(token).tv).toBe(2);
  });
});
