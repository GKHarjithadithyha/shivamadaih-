import { useId } from "react";

/** A labelled text input or textarea. */
export function Field({
  label,
  name,
  rows,
  hint,
  ...rest
}: {
  label: string;
  name: string;
  rows?: number;
  hint?: string;
  defaultValue?: string | number | null;
  type?: string;
  required?: boolean;
  lang?: string;
  maxLength?: number;
  minLength?: number;
  autoComplete?: string;
  placeholder?: string;
  step?: string;
}) {
  const id = useId();
  const { defaultValue, ...props } = rest;
  const shared = {
    ...props,
    id,
    name,
    defaultValue: defaultValue ?? "",
    "aria-describedby": hint ? `${id}-hint` : undefined,
  };
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {rows ? <textarea {...shared} rows={rows} /> : <input {...shared} />}
      {hint && (
        <p className="hint" id={`${id}-hint`}>
          {hint}
        </p>
      )}
    </div>
  );
}

/** The same field in English and Kannada, named `<name>_en` and `<name>_kn`. */
export function BilingualField({
  label,
  name,
  values,
  rows,
  maxLength,
}: {
  label: string;
  name: string;
  values?: Record<string, unknown> | null;
  rows?: number;
  maxLength?: number;
}) {
  return (
    <div className="columns">
      {(["en", "kn"] as const).map((locale) => (
        <Field
          key={locale}
          label={`${label} (${locale === "en" ? "English" : "ಕನ್ನಡ"})`}
          name={`${name}_${locale}`}
          lang={locale}
          rows={rows}
          maxLength={maxLength}
          defaultValue={values?.[`${name}_${locale}`] as string | null | undefined}
        />
      ))}
    </div>
  );
}

export function SelectField({
  label,
  name,
  options,
  defaultValue,
  empty,
  required,
}: {
  label: string;
  name: string;
  options: readonly { value: string; label: string }[];
  defaultValue?: string | null;
  empty?: string;
  required?: boolean;
}) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} name={name} defaultValue={defaultValue ?? ""} required={required}>
        {empty !== undefined && <option value="">{empty}</option>}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
