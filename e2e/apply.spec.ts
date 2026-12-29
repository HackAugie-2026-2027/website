import { createHash, randomUUID } from "node:crypto";
import { Firestore } from "@google-cloud/firestore";
import { expect, test, type Page } from "@playwright/test";

if (!process.env.FIRESTORE_EMULATOR_HOST) {
  throw new Error("Run with `npm run test:e2e`, which starts the emulator");
}
const db = new Firestore({ projectId: "demo-hackaugie" });

async function saved(email: string) {
  const id = createHash("sha256").update(email).digest("hex");
  return (await db.collection("applications").doc(id).get()).data();
}

async function fillIn(page: Page, email: string) {
  await page.getByLabel("First name").fill("Ada");
  await page.getByLabel("Last name").fill("Lovelace");
  await page.getByLabel("School email").fill(email);
  await page.getByLabel("Phone number").fill("605-555-0100");
  await page.getByLabel("Age", { exact: true }).selectOption("19");
  await page.getByLabel("Country of residence").selectOption("United States");
  await page.getByLabel("School", { exact: true }).fill("Augustana");
  await page.getByLabel("Current level of study").selectOption("graduate");
  await page.getByLabel("Major or field of study").fill("Mathematics");
  await page.getByLabel("Graduation year").fill("2028");
  await page.getByLabel("Programming experience").selectOption("Beginner");
  const team = page.getByRole("group", { name: "already have a team" });
  await team.getByLabel("Yes").check();
  await page.getByLabel("Teammates' names").fill("Grace");
  await page.getByLabel("T-shirt size").selectOption("M");
  const photos = page.getByRole("group", { name: "photos and videos" });
  await photos.getByLabel("No").check();
  await page.getByLabel("MLH Code of Conduct").check();
  await page.getByLabel("I authorize you to share").check();
}

const submit = (page: Page) =>
  page.getByRole("button", { name: "Submit application" }).click();

const spamCheckPassed = (page: Page) =>
  expect(page.locator('[name="cf-turnstile-response"]')).toHaveValue(/.+/, {
    timeout: 20_000,
  });

test("a student can apply", async ({ page }) => {
  const email = `${randomUUID()}@example.edu`;
  await page.goto("/");
  await page.getByRole("link", { name: "Apply" }).click();
  await fillIn(page, email);
  await expect(page.locator("#schools option").first()).toHaveAttribute(
    "value",
    /^Augustana/,
  );
  await spamCheckPassed(page);
  await submit(page);
  await expect(page).toHaveURL("/apply/thanks");
  await expect(
    page.getByRole("heading", { name: "Thanks for applying!" }),
  ).toBeVisible();
  expect(await saved(email)).toMatchObject({
    firstName: "Ada",
    age: 19,
    country: "US",
    graduationYear: 2028,
    hasTeam: true,
    teammates: "Grace",
    mediaRelease: false,
    mlhEmailOptIn: false,
    status: "submitted",
  });
});

test("mistakes are explained next to each question", async ({ page }) => {
  await page.goto("/apply");
  await submit(page);
  await expect(page.getByText("Enter your first name")).toBeVisible();
  await expect(page.getByLabel("First name")).toBeFocused();
  // Every required question, and none of the optional ones.
  await expect(page.locator('[id$="-error"]')).toHaveCount(16);

  await fillIn(page, "not-an-email");
  await submit(page);
  await expect(page.locator('[id$="-error"]')).toHaveCount(1);
  await expect(page.getByLabel("School email")).toBeFocused();
});

test("answers survive a server error, and trying again works", async ({
  page,
}) => {
  const email = `${randomUUID()}@example.edu`;
  await page.route("/api/apply", (route) => route.fulfill({ status: 500 }), {
    times: 1,
  });
  await page.goto("/apply");
  await fillIn(page, email);
  await spamCheckPassed(page);
  await submit(page);
  await expect(page.getByText("Something went wrong")).toBeVisible();
  await expect(page.getByLabel("First name")).toHaveValue("Ada");
  await spamCheckPassed(page);
  await submit(page);
  await expect(page).toHaveURL("/apply/thanks");
  expect(await saved(email)).toBeDefined();
});
