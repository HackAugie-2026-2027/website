import { randomUUID } from "node:crypto";

export function validForm(overrides: Record<string, unknown> = {}) {
  return {
    firstName: "Ada",
    lastName: "Lovelace",
    email: `${randomUUID()}@example.edu`,
    school: "Augustana",
    major: "Mathematics",
    levelOfStudy: "undergraduate_3_plus_year",
    graduationYear: 2028,
    country: "US",
    phone: "+1 (605) 555-0100",
    age: 20,
    experience: "beginner",
    shirtSize: "M",
    hasTeam: false,
    agreeToCodeOfConduct: true,
    agreeToMlhSharing: true,
    mlhEmailOptIn: false,
    mediaRelease: false,
    ...overrides,
  };
}
