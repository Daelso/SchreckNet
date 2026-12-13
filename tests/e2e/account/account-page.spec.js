const { test, expect } = require("@playwright/test");
const { closePool } = require("../fixtures/seed");
const {
  seedUser,
  signTokens,
  countUserRows,
  removeUser,
} = require("../fixtures/users");
const { hideWebpackOverlay } = require("../helpers/quasar");

async function logInAs(context, user) {
  const tokens = signTokens(user);
  await context.addCookies(
    Object.entries(tokens).map(([name, value]) => ({
      name,
      value,
      domain: "localhost",
      path: "/",
      httpOnly: true,
      secure: false,
      sameSite: "Lax",
    }))
  );
}

test.describe("/account page", () => {
  let user;
  test.afterEach(async () => {
    await removeUser(user);
    user = undefined;
  });
  test.afterAll(closePool);

  test("logged out visitors are asked to log in", async ({ page }) => {
    await page.goto("/account");
    await hideWebpackOverlay(page);
    await expect(
      page.getByText("Log in to manage your account and data.")
    ).toBeVisible();
  });

  test("download, then delete the account", async ({ page, context }) => {
    user = await seedUser();
    await logInAs(context, user);
    await page.goto("/account");
    await hideWebpackOverlay(page);

    await expect(
      page.getByRole("heading", { name: "Your Account" })
    ).toBeVisible();
    await expect(page.getByText(user.email)).toBeVisible();

    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "Download my data" }).click(),
    ]);
    expect(download.suggestedFilename()).toBe("schrecknet-data.json");

    const deleteButton = page.getByRole("button", {
      name: "Delete my account",
    });
    await page.getByLabel("Your password").fill(user.password);
    await expect(deleteButton).toBeDisabled();
    await page.getByLabel("Type DELETE to confirm").fill("DELETE");
    await expect(deleteButton).toBeEnabled();
    await deleteButton.click();

    await page.waitForURL((url) => url.pathname === "/");
    expect((await countUserRows(user)).users).toBe(0);
  });

  test("a wrong password shows an error and keeps the account", async ({
    page,
    context,
  }) => {
    user = await seedUser();
    await logInAs(context, user);
    await page.goto("/account");
    await hideWebpackOverlay(page);

    await page.getByLabel("Your password").fill("not-my-password");
    await page.getByLabel("Type DELETE to confirm").fill("DELETE");
    await page.getByRole("button", { name: "Delete my account" }).click();

    await expect(page.getByRole("alert")).toHaveText("Incorrect password.");
    await expect(page).toHaveURL(/\/account$/);
    expect((await countUserRows(user)).users).toBe(1);
  });
});
