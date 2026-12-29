"use client";

import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import {
  applicationFormSchema,
  MAX_AGE,
  MIN_AGE,
  SHIRT_SIZES,
} from "@/server/validation/application";
import type { Option } from "./countries";
import {
  Checkbox,
  SelectField,
  TextArea,
  TextField,
  YesNo,
  type FieldErrors,
} from "./fields";
import { readForm } from "./form-data";
import { SchoolField } from "./school-field";

// MLH's wording for each option.
const LEVELS: Option[] = [
  { value: "less_than_high_school", label: "Less than Secondary / High School" },
  { value: "high_school", label: "Secondary / High School" },
  {
    value: "undergraduate_2_year",
    label:
      "Undergraduate University (2 year - community college or similar)",
  },
  {
    value: "undergraduate_3_plus_year",
    label: "Undergraduate University (3+ year)",
  },
  {
    value: "graduate",
    label: "Graduate University (Masters, Professional, Doctoral, etc)",
  },
  { value: "bootcamp", label: "Code School / Bootcamp" },
  {
    value: "vocational",
    label: "Other Vocational / Trade Program or Apprenticeship",
  },
  { value: "postdoc", label: "Post Doctorate" },
  { value: "other", label: "Other" },
  { value: "not_a_student", label: "I'm not currently a student" },
  { value: "prefer_not_to_answer", label: "Prefer not to answer" },
];

const EXPERIENCE: Option[] = [
  { value: "none", label: "None yet" },
  { value: "beginner", label: "Beginner" },
  { value: "intermediate", label: "Intermediate" },
  { value: "advanced", label: "Advanced" },
];

const AGES: Option[] = Array.from({ length: MAX_AGE - MIN_AGE + 1 }, (_, i) => {
  const age = String(MIN_AGE + i);
  return { value: age, label: age };
});

const SIZES: Option[] = SHIRT_SIZES.map((size) => ({ value: size, label: size }));

const MLH_POLICIES = "https://github.com/MLH/mlh-policies/blob/main";

/** Replaces the schema's technical messages for empty or unusable answers. */
const MESSAGES: Record<string, string> = {
  firstName: "Enter your first name",
  lastName: "Enter your last name",
  email: "Enter a valid email address",
  phone: "Enter a valid phone number",
  age: "Choose your age",
  country: "Choose your country",
  school: "Enter your school",
  levelOfStudy: "Choose your level of study",
  major: "Enter your major",
  graduationYear: "Enter a year between 1950 and 2045",
  experience: "Choose your experience level",
  hasTeam: "Choose yes or no",
  shirtSize: "Choose a shirt size",
  mediaRelease: "Choose yes or no",
};

function friendly(errors: FieldErrors): FieldErrors {
  return Object.fromEntries(
    Object.entries(errors).map(([name, messages]) => [
      name,
      MESSAGES[name] ? [MESSAGES[name]] : messages,
    ]),
  );
}

const PROBLEMS: Record<number, string> = {
  403: "The spam check didn't go through. Please try again.",
  429: "Too many attempts from your network. Please wait 10 minutes and try again.",
};

function PolicyLink({ href, children }: { href: string; children: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener"
      className="text-brand underline"
    >
      {children}
    </a>
  );
}

const section = "space-y-5";
const heading = "text-xl font-bold";

export function ApplyForm(props: {
  countries: Option[];
  turnstileSiteKey: string;
}) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const turnstile = useRef<TurnstileInstance>(null);
  const [token, setToken] = useState<string>();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [problem, setProblem] = useState<string>();
  const [sending, setSending] = useState(false);
  const [hasTeam, setHasTeam] = useState(false);

  // After a failed submit, go to the first question that needs fixing.
  useEffect(() => {
    if (Object.keys(errors).length === 0) return;
    form.current
      ?.querySelector<HTMLElement>(
        "[aria-invalid]:not(fieldset), fieldset[aria-invalid] input",
      )
      ?.focus();
  }, [errors]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    setProblem(undefined);

    const answers = readForm(new FormData(event.currentTarget));
    const checked = applicationFormSchema.safeParse(answers);
    if (!checked.success) {
      setErrors(friendly(z.flattenError(checked.error).fieldErrors));
      setProblem("Some answers need fixing.");
      return;
    }
    setErrors({});
    if (!token) {
      setProblem(
        "The spam check hasn't finished. Wait a moment, then submit again.",
      );
      return;
    }

    setSending(true);
    try {
      const response = await fetch("/api/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...answers, turnstileToken: token }),
      });
      if (response.ok) {
        router.push("/apply/thanks");
        return;
      }
      if (response.status === 400) {
        const body = (await response.json()) as { fields?: FieldErrors };
        setErrors(friendly(body.fields ?? {}));
        setProblem("Some answers need fixing.");
      } else {
        setProblem(
          PROBLEMS[response.status] ??
            "Something went wrong on our side. Your answers are still here, so please try again in a minute.",
        );
      }
    } catch {
      setProblem(
        "We couldn't reach the server. Check your connection and try again.",
      );
    }
    // A token works once, so get a new one for the next try.
    setToken(undefined);
    turnstile.current?.reset();
    setSending(false);
  }

  return (
    // method="post" keeps answers out of the address bar if someone submits
    // before the script has loaded.
    <form
      ref={form}
      method="post"
      noValidate
      onSubmit={submit}
      className="mt-8 space-y-10"
    >
      <section className={section}>
        <h2 className={heading}>About you</h2>
        <TextField
          name="firstName"
          label="First name"
          errors={errors}
          maxLength={100}
          autoComplete="given-name"
        />
        <TextField
          name="lastName"
          label="Last name"
          errors={errors}
          maxLength={100}
          autoComplete="family-name"
        />
        <TextField
          name="email"
          label="School email"
          hint="We'll send your confirmation and decision here."
          errors={errors}
          type="email"
          maxLength={254}
          autoComplete="email"
        />
        <TextField
          name="phone"
          label="Phone number"
          hint="So we can reach you about the event. Include the country code if it isn't a US number."
          errors={errors}
          type="tel"
          maxLength={30}
          autoComplete="tel"
        />
        <SelectField name="age" label="Age" errors={errors} options={AGES} />
        <SelectField
          name="country"
          label="Country of residence"
          errors={errors}
          options={props.countries}
          autoComplete="country"
        />
      </section>

      <section className={section}>
        <h2 className={heading}>School</h2>
        <SchoolField errors={errors} />
        <SelectField
          name="levelOfStudy"
          label="Current level of study"
          errors={errors}
          options={LEVELS}
        />
        <TextField
          name="major"
          label="Major or field of study"
          hint="Undecided is fine."
          errors={errors}
          maxLength={200}
        />
        <TextField
          name="graduationYear"
          label="Graduation year"
          hint="Your expected year, or the year you graduated."
          errors={errors}
          inputMode="numeric"
          maxLength={4}
        />
      </section>

      <section className={section}>
        <h2 className={heading}>Hacking</h2>
        <SelectField
          name="experience"
          label="Programming experience"
          errors={errors}
          options={EXPERIENCE}
        />
        <YesNo
          name="hasTeam"
          label="Do you already have a team?"
          errors={errors}
          onChange={setHasTeam}
        />
        {hasTeam && (
          <TextField
            name="teammates"
            label="Teammates' names"
            optional
            errors={errors}
            maxLength={500}
          />
        )}
        <TextArea
          name="goals"
          label="What do you hope to build or learn?"
          optional
          errors={errors}
          maxLength={2000}
        />
        <TextField
          name="links"
          label="GitHub, LinkedIn or portfolio"
          optional
          errors={errors}
          maxLength={1000}
        />
      </section>

      <section className={section}>
        <h2 className={heading}>At the event</h2>
        <SelectField
          name="shirtSize"
          label="T-shirt size"
          errors={errors}
          options={SIZES}
        />
        <TextField
          name="dietary"
          label="Dietary restrictions or allergies"
          optional
          errors={errors}
          maxLength={500}
        />
        <TextArea
          name="accessibility"
          label="Accessibility needs"
          optional
          errors={errors}
          maxLength={1000}
        />
        <TextField
          name="heardAbout"
          label="How did you hear about HackAugie?"
          optional
          errors={errors}
          maxLength={500}
        />
        <YesNo
          name="mediaRelease"
          label="May we use photos and videos of you from the event?"
          hint="For example, on Instagram or in a recap video. Your answer doesn't affect your application."
          errors={errors}
        />
      </section>

      <section className={section}>
        <h2 className={heading}>Agreements</h2>
        <Checkbox name="agreeToCodeOfConduct" errors={errors}>
          I have read and agree to the{" "}
          <PolicyLink href={`${MLH_POLICIES}/code-of-conduct.md`}>
            MLH Code of Conduct
          </PolicyLink>
          .
        </Checkbox>
        <Checkbox name="agreeToMlhSharing" errors={errors}>
          I authorize you to share my application/registration information with
          Major League Hacking for event administration, ranking, and MLH/DEV
          administration (including the creation of linked accounts on MLH and
          DEV (<PolicyLink href="https://dev.to/">dev.to</PolicyLink>)) in line
          with the MLH Privacy Policy. I further agree to the terms of both the{" "}
          <PolicyLink href={`${MLH_POLICIES}/contest-terms.md`}>
            MLH Contest Terms and Conditions
          </PolicyLink>{" "}
          and the{" "}
          <PolicyLink href={`${MLH_POLICIES}/privacy-policy.md`}>
            MLH Privacy Policy
          </PolicyLink>
          .
        </Checkbox>
        <Checkbox name="mlhEmailOptIn" optional errors={errors}>
          I authorize MLH and DEV to send me occasional emails about relevant
          events, career opportunities, and community announcements.
        </Checkbox>
      </section>

      <div className="space-y-4">
        {props.turnstileSiteKey && (
          <Turnstile
            ref={turnstile}
            siteKey={props.turnstileSiteKey}
            onSuccess={setToken}
            onExpire={() => setToken(undefined)}
            onError={() => setToken(undefined)}
            options={{ size: "flexible", theme: "light" }}
          />
        )}
        <p role="alert" className="font-semibold text-error">
          {problem}
        </p>
        <button
          type="submit"
          aria-disabled={sending}
          className="w-full rounded bg-brand px-6 py-3 text-lg font-semibold text-white hover:bg-brand-dark aria-disabled:opacity-60 sm:w-auto"
        >
          {sending ? "Sending…" : "Submit application"}
        </button>
      </div>
    </form>
  );
}
