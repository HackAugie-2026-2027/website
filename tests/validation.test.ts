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

  it("requires age without turning away under-18s", () => {
    expect(accepts({ age: 16 })).toBe(true);
    expect(accepts({ age: 12 })).toBe(false);
    expect(accepts({ age: undefined })).toBe(false);
  });

  it.each(["6055550100", "+44 20 7946 0958", "605-555-0100"])(
    "accepts the phone number %s",
    (phone) => expect(accepts({ phone })).toBe(true),
  );

  it.each([
    { email: "nope" },
    { firstName: " " },
    { firstName: "a".repeat(101) },
    { shirtSize: "huge" },
    { graduationYear: "2028" },
    { country: "USA" },
    { phone: "call me" },
    { phone: "12345" },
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
