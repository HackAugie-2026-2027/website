import type { ComponentProps, ReactNode } from "react";
import type { Option } from "./countries";

export type FieldErrors = Record<string, string[] | undefined>;

const control =
  "mt-1 block w-full rounded border border-line bg-white px-3 py-2 text-base aria-invalid:border-2 aria-invalid:border-error";

type Common = {
  name: string;
  label: string;
  hint?: string;
  optional?: boolean;
  errors: FieldErrors;
};

function describe(name: string, hint: string | undefined, errors: FieldErrors) {
  const ids = [hint && `${name}-hint`, errors[name] && `${name}-error`];
  return {
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": ids.filter(Boolean).join(" ") || undefined,
  } as const;
}

function ErrorText({ name, errors }: { name: string; errors: FieldErrors }) {
  if (!errors[name]) return null;
  return (
    <p id={`${name}-error`} className="mt-1 text-sm font-semibold text-error">
      {errors[name][0]}
    </p>
  );
}

function Field({
  name,
  label,
  hint,
  optional,
  errors,
  children,
}: Common & { children: ReactNode }) {
  return (
    <div>
      <label htmlFor={name} className="font-semibold">
        {label}
        {optional && <span className="font-normal text-muted"> (optional)</span>}
      </label>
      {hint && (
        <p id={`${name}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      )}
      {children}
      <ErrorText name={name} errors={errors} />
    </div>
  );
}

export function TextField({
  name,
  label,
  hint,
  optional,
  errors,
  ...input
}: Common & ComponentProps<"input">) {
  return (
    <Field {...{ name, label, hint, optional, errors }}>
      <input
        id={name}
        name={name}
        required={!optional}
        className={control}
        {...describe(name, hint, errors)}
        {...input}
      />
    </Field>
  );
}

export function TextArea({
  name,
  label,
  hint,
  optional,
  errors,
  ...input
}: Common & ComponentProps<"textarea">) {
  return (
    <Field {...{ name, label, hint, optional, errors }}>
      <textarea
        id={name}
        name={name}
        required={!optional}
        rows={3}
        className={control}
        {...describe(name, hint, errors)}
        {...input}
      />
    </Field>
  );
}

export function SelectField({
  name,
  label,
  hint,
  optional,
  errors,
  options,
  ...input
}: Common & { options: Option[] } & ComponentProps<"select">) {
  return (
    <Field {...{ name, label, hint, optional, errors }}>
      <select
        id={name}
        name={name}
        required={!optional}
        defaultValue=""
        className={control}
        {...describe(name, hint, errors)}
        {...input}
      >
        <option value="" disabled>
          Choose one
        </option>
        {options.map(({ value, label }) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
    </Field>
  );
}

export function YesNo({
  name,
  label,
  hint,
  errors,
  onChange,
}: Common & { onChange?: (yes: boolean) => void }) {
  return (
    <fieldset {...describe(name, hint, errors)}>
      <legend className="font-semibold">{label}</legend>
      {hint && (
        <p id={`${name}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      )}
      <div className="mt-1 flex gap-6">
        {["yes", "no"].map((value) => (
          <label key={value} className="flex items-center gap-2 py-1">
            <input
              type="radio"
              name={name}
              value={value}
              required
              className="size-5 accent-brand"
              onChange={() => onChange?.(value === "yes")}
            />
            {value === "yes" ? "Yes" : "No"}
          </label>
        ))}
      </div>
      <ErrorText name={name} errors={errors} />
    </fieldset>
  );
}

export function Checkbox({
  name,
  optional,
  errors,
  children,
}: Omit<Common, "label" | "hint"> & { children: ReactNode }) {
  return (
    <div>
      <div className="flex items-start gap-3">
        <input
          type="checkbox"
          id={name}
          name={name}
          required={!optional}
          className="mt-1 size-5 shrink-0 accent-brand"
          {...describe(name, undefined, errors)}
        />
        <label htmlFor={name}>
          {children}
          {optional && <span className="text-muted"> (optional)</span>}
        </label>
      </div>
      <ErrorText name={name} errors={errors} />
    </div>
  );
}
