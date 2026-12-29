"use client";

import { useEffect, useState } from "react";
import { TextField, type FieldErrors } from "./fields";

/** Suggests names from MLH's list, but accepts any school. */
export function SchoolField({ errors }: { errors: FieldErrors }) {
  const [query, setQuery] = useState("");
  const [schools, setSchools] = useState<string[]>([]);

  useEffect(() => {
    if (query.trim().length < 2) return;
    const abort = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(
          `/api/schools?q=${encodeURIComponent(query)}`,
          { signal: abort.signal },
        );
        if (response.ok) setSchools(await response.json());
      } catch {
        // Suggestions are a convenience; typing the name still works.
      }
    }, 200);
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [query]);

  return (
    <>
      <TextField
        name="school"
        label="School"
        hint="Start typing and pick your school. If it isn't listed, type its full name."
        errors={errors}
        maxLength={200}
        list="schools"
        autoComplete="off"
        onChange={(event) => setQuery(event.target.value)}
      />
      <datalist id="schools">
        {schools.map((school) => (
          <option key={school} value={school} />
        ))}
      </datalist>
    </>
  );
}
