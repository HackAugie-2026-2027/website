import type { z } from "zod";
import type { applicationFormSchema } from "@/server/validation/application";

/** Turns the form's text values into the JSON that POST /api/apply takes. */
export function readForm(data: FormData) {
  const text = (name: string) => String(data.get(name) ?? "");
  const number = (name: string) =>
    text(name).trim() ? Number(text(name)) : undefined;
  const yesNo = (name: string) =>
    data.has(name) ? data.get(name) === "yes" : undefined;

  return {
    firstName: text("firstName"),
    lastName: text("lastName"),
    email: text("email"),
    phone: text("phone"),
    age: number("age"),
    country: text("country"),
    school: text("school"),
    levelOfStudy: text("levelOfStudy"),
    major: text("major"),
    graduationYear: number("graduationYear"),
    experience: text("experience"),
    hasTeam: yesNo("hasTeam"),
    teammates: text("teammates"),
    goals: text("goals"),
    links: text("links"),
    shirtSize: text("shirtSize"),
    dietary: text("dietary"),
    accessibility: text("accessibility"),
    heardAbout: text("heardAbout"),
    mediaRelease: yesNo("mediaRelease"),
    agreeToCodeOfConduct: data.has("agreeToCodeOfConduct"),
    agreeToMlhSharing: data.has("agreeToMlhSharing"),
    mlhEmailOptIn: data.has("mlhEmailOptIn"),
  } satisfies Record<keyof z.input<typeof applicationFormSchema>, unknown>;
}
