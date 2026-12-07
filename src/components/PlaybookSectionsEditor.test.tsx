import { describe, it, expect } from "vitest";
import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PlaybookSectionsEditor } from "./PlaybookSectionsEditor";
import { cleanSections, parseSections } from "@/lib/parseSections";

const start = [
  {
    key: "fate",
    label: "Fate",
    kind: "fields",
    fields: [{ key: "found", label: "Found out", kind: "select", choices: ["Dreams"] }],
  },
];

function Harness() {
  const [json, setJson] = useState(JSON.stringify(start));
  return (
    <>
      <PlaybookSectionsEditor json={json} onChange={setJson} />
      <output data-testid="draft">{json}</output>
    </>
  );
}
const sections = () => cleanSections(parseSections(screen.getByTestId("draft").textContent!));

describe("PlaybookSectionsEditor", () => {
  it("renames a section without changing its key, so saved picks still match", async () => {
    render(<Harness />);
    await userEvent.type(screen.getByLabelText("Section 1 title"), " Table");
    expect(sections()[0]).toMatchObject({ key: "fate", label: "Fate Table" });
  });

  it("edits choices one per line", async () => {
    render(<Harness />);
    await userEvent.type(screen.getByLabelText("Section 1 field 1 choices"), "\nVisions\n");
    expect(sections()[0].fields[0].choices).toEqual(["Dreams", "Visions"]);
  });

  it("adds sections and fields with unique keys", async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole("button", { name: "Add section" }));
    await userEvent.type(screen.getByLabelText("Section 2 title"), "Gear");
    await userEvent.click(screen.getByRole("button", { name: "Add field to section 2" }));
    await userEvent.click(screen.getByRole("button", { name: "Add field to section 2" }));
    await userEvent.type(screen.getByLabelText("Section 2 field 1 label"), "One");
    await userEvent.type(screen.getByLabelText("Section 2 field 2 label"), "Two");
    const added = sections()[1];
    expect(added.label).toBe("Gear");
    expect(new Set(added.fields.map((f) => f.key)).size).toBe(2);
    expect(added.key).not.toBe("fate");
  });

  it("asks before removing a section", async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole("button", { name: "Remove section 1" }));
    expect(sections()).toHaveLength(1);
    await userEvent.click(screen.getByRole("button", { name: "Remove section" }));
    expect(sections()).toHaveLength(0);
  });

  it("refuses to save a blank title", () => {
    expect(() => cleanSections(parseSections('[{"key":"a","label":" ","kind":"fields","fields":[]}]'))).toThrow(
      /section 1 needs a title/i
    );
  });
});
