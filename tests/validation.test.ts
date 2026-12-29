import { describe, expect, it } from "vitest";
import {
  applicationFormSchema,
  toApplication,
} from "@/server/validation/application";
import { validForm } from "./fixtures";

const accepts = (overrides: Record<string, unknown>) =>
  applicationFormSchema.safeParse(validForm(overrides)).success;

describe("application form", () => {
  it("normalizes email and blank answers", () => {
    const form = applicationFormSchema.parse(
      validForm({ email: "  Ada@Example.EDU ", dietary: "  ", goals: " Learn " }),
    );
    expect(form).toMatchObject({
      email: "ada@example.edu",
      dietary: null,
      goals: "Learn",
      links: null,
    });
  });

  it("requires both agreements", () => {
    expect(accepts({ agreeToCodeOfConduct: false })).toBe(false);
    expect(accepts({ agreeToMlhSharing: false })).toBe(false);
  });

  it("requires a photo release answer but allows no", () => {
    expect(accepts({ mediaRelease: false })).toBe(true);
    expect(accepts({ mediaRelease: undefined })).toBe(false);
  });

  it("records age without blocking minors", () => {
    expect(accepts({ is18OrOlder: false })).toBe(true);
    expect(accepts({ is18OrOlder: undefined })).toBe(false);
  });

  it.each([
    { email: "nope" },
    { firstName: " " },
    { firstName: "a".repeat(101) },
    { shirtSize: "huge" },
    { graduationYear: "2028" },
    { country: "USA" },
  ])("rejects %o", (overrides) => {
    expect(accepts(overrides)).toBe(false);
  });

  it("drops teammates without a team, and fields the form doesn't have", () => {
    const form = applicationFormSchema.parse(
      validForm({ teammates: "Grace", status: "accepted", reviewedBy: "me" }),
    );
    const saved = toApplication(form, new Date());
    expect(saved).toMatchObject({
      teammates: null,
      status: "submitted",
      reviewedBy: null,
    });
    expect(saved).not.toHaveProperty("agreeToCodeOfConduct");
  });
});
