import type { PlaybookOptionSection } from "./playbookOptions";

const FIELD_KINDS = ["select", "multiselect", "text", "number"];
const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object";
const hasStrings = (v: Record<string, unknown>, keys: string[]) => keys.every((k) => typeof v[k] === "string");

/** Parses edited sections, rejecting anything the options UI could not render. */
export function parseSections(json: string): PlaybookOptionSection[] {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch (err) {
    throw new Error(`Invalid JSON: ${err instanceof Error ? err.message : String(err)}`);
  }
  if (!Array.isArray(data)) throw new Error("Sections must be a JSON array.");
  data.forEach((section, i) => {
    const where = `Section ${i + 1}`;
    if (
      !isObject(section) ||
      !hasStrings(section, ["key", "label"]) ||
      !["fields", "repeatable"].includes(section.kind as string) ||
      !Array.isArray(section.fields)
    ) {
      throw new Error(`${where} needs "key", "label", "kind" ("fields" or "repeatable") and a "fields" array.`);
    }
    if (section.kind === "repeatable" && (typeof section.itemLabel !== "string" || typeof section.max !== "number")) {
      throw new Error(`${where} is repeatable, so it needs "itemLabel" and a numeric "max".`);
    }
    section.fields.forEach((field: unknown, j: number) => {
      if (
        !isObject(field) ||
        !hasStrings(field, ["key", "label"]) ||
        !FIELD_KINDS.includes(field.kind as string) ||
        (field.choices !== undefined && !Array.isArray(field.choices))
      ) {
        throw new Error(`${where}, field ${j + 1} needs "key", "label", a valid "kind" and, if given, a "choices" array.`);
      }
    });
  });
  return data as PlaybookOptionSection[];
}

/** Tidies a parsed draft for saving: trims choices, drops blank ones and requires titles. */
export function cleanSections(sections: PlaybookOptionSection[]): PlaybookOptionSection[] {
  return sections.map((section, i) => {
    const where = `Section ${i + 1}`;
    if (!section.label.trim()) throw new Error(`${where} needs a title.`);
    if (section.kind === "repeatable" && !section.itemLabel.trim()) throw new Error(`${where} needs an item name.`);
    return {
      ...section,
      fields: section.fields.map((field, j) => {
        if (!field.label.trim()) throw new Error(`${where}, field ${j + 1} needs a label.`);
        if (!field.choices) return field;
        return { ...field, choices: field.choices.map((c) => c.trim()).filter(Boolean) };
      }),
    };
  });
}
