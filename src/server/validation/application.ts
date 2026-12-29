import { z } from "zod";

// No server-only imports here, so the form can use the same schema.

export const LEVELS_OF_STUDY = [
  "less_than_high_school",
  "high_school",
  "undergraduate_2_year",
  "undergraduate_3_plus_year",
  "graduate",
  "bootcamp",
  "vocational",
  "postdoc",
  "other",
  "not_a_student",
  "prefer_not_to_answer",
] as const;

export const MIN_AGE = 13;
export const MAX_AGE = 99;

export const EXPERIENCE_LEVELS = [
  "none",
  "beginner",
  "intermediate",
  "advanced",
] as const;

export const SHIRT_SIZES = ["XS", "S", "M", "L", "XL", "2XL", "3XL"] as const;

export const APPLICATION_STATUSES = [
  "submitted",
  "accepted",
  "rejected",
  "withdrawn",
  "checked_in",
] as const;

const requiredText = (max: number) => z.string().trim().min(1).max(max);

/** Blank or missing answers are stored as null. */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((value) => value || null);

const mustAgree = z.literal(true, { error: "You must agree to continue" });

/** What the application form sends. */
export const applicationFormSchema = z
  .object({
    firstName: requiredText(100),
    lastName: requiredText(100),
    email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
    phone: z
      .string()
      .trim()
      .max(30)
      .regex(/^\+?(?:[\s().-]*\d){7,15}$/, "Enter a valid phone number"),
    school: requiredText(200),
    major: requiredText(200),
    levelOfStudy: z.enum(LEVELS_OF_STUDY),
    graduationYear: z.number().int().min(1950).max(2045),
    country: z
      .string()
      .regex(/^[A-Z]{2}$/, "Use a two-letter country code"),
    // MLH requires age. Whether under-18s may attend is undecided, so they
    // are not turned away here.
    age: z.number().int().min(MIN_AGE).max(MAX_AGE),
    experience: z.enum(EXPERIENCE_LEVELS),
    shirtSize: z.enum(SHIRT_SIZES),
    dietary: optionalText(500),
    accessibility: optionalText(1000),
    hasTeam: z.boolean(),
    teammates: optionalText(500),
    goals: optionalText(2000),
    heardAbout: optionalText(500),
    links: optionalText(1000),
    agreeToCodeOfConduct: mustAgree,
    agreeToMlhSharing: mustAgree,
    mlhEmailOptIn: z.boolean(),
    // An answer is required, but "no" is allowed.
    mediaRelease: z.boolean(),
  })
  .transform((form) => ({
    ...form,
    teammates: form.hasTeam ? form.teammates : null,
  }));

export type ApplicationForm = z.output<typeof applicationFormSchema>;

/** A document in the `applications` collection. */
export const applicationSchema = z.strictObject({
  createdAt: z.date(),
  updatedAt: z.date(),
  firstName: z.string(),
  lastName: z.string(),
  email: z.email(),
  phone: z.string(),
  school: z.string(),
  major: z.string(),
  levelOfStudy: z.enum(LEVELS_OF_STUDY),
  graduationYear: z.number().int(),
  country: z.string(),
  age: z.number().int(),
  experience: z.enum(EXPERIENCE_LEVELS),
  shirtSize: z.enum(SHIRT_SIZES),
  dietary: z.string().nullable(),
  accessibility: z.string().nullable(),
  hasTeam: z.boolean(),
  teammates: z.string().nullable(),
  goals: z.string().nullable(),
  heardAbout: z.string().nullable(),
  links: z.string().nullable(),
  cocAgreedAt: z.date(),
  mlhShareAgreedAt: z.date(),
  mlhEmailOptIn: z.boolean(),
  mediaRelease: z.boolean(),
  status: z.enum(APPLICATION_STATUSES),
  reviewedBy: z.string().nullable(),
  reviewedAt: z.date().nullable(),
  reviewNotes: z.string().nullable(),
});

export type Application = z.infer<typeof applicationSchema>;

export function toApplication(form: ApplicationForm, now: Date): Application {
  const { agreeToCodeOfConduct, agreeToMlhSharing, ...answers } = form;
  return applicationSchema.parse({
    ...answers,
    createdAt: now,
    updatedAt: now,
    cocAgreedAt: now,
    mlhShareAgreedAt: now,
    status: "submitted",
    reviewedBy: null,
    reviewedAt: null,
    reviewNotes: null,
  });
}
