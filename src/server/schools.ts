import schools from "./schools.json";

const MAX_RESULTS = 10;
const index = schools.map((name) => ({ name, lower: name.toLowerCase() }));

/** Schools containing every word typed; names starting with it come first. */
export function searchSchools(query: string): string[] {
  const text = query.trim().toLowerCase().slice(0, 100);
  if (text.length < 2) return [];
  const words = text.split(/\s+/);
  const matches = index.filter(({ lower }) =>
    words.every((word) => lower.includes(word)),
  );
  return [
    ...matches.filter(({ lower }) => lower.startsWith(text)),
    ...matches.filter(({ lower }) => !lower.startsWith(text)),
  ]
    .slice(0, MAX_RESULTS)
    .map(({ name }) => name);
}
