import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import SessionDetailPage from "./page";
import { MAX_TRANSCRIPT_BYTES } from "@/lib/sessions";

const fs = vi.hoisted(() => ({
  getDoc: vi.fn(),
  getDocs: vi.fn(),
  updateDoc: vi.fn(),
}));
const auth = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));
const push = vi.hoisted(() => vi.fn());
const deleteSession = vi.hoisted(() => vi.fn());
const showToast = vi.hoisted(() => vi.fn());
const downloadText = vi.hoisted(() => vi.fn());
const notes = vi.hoisted(() => ({ error: "" }));

vi.mock("@/lib/firebase", () => ({ db: {} }));
vi.mock("firebase/firestore", () => ({
  collection: (_db: unknown, ...p: string[]) => p.join("/"),
  doc: (_db: unknown, ...p: string[]) => p.join("/"),
  query: (path: string) => path,
  orderBy: vi.fn(),
  getDoc: fs.getDoc,
  getDocs: fs.getDocs,
  updateDoc: fs.updateDoc,
}));
vi.mock("@/lib/auth", () => ({ useAuth: () => auth.value }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/lib/campaign", () => ({ deleteSession }));
vi.mock("@/lib/toast", () => ({ showToast }));
vi.mock("@/lib/keeperNotes", () => ({ saveKeeperNotes: vi.fn() }));
vi.mock("@/lib/useKeeperNotes", () => ({
  useKeeperNotes: () => ({ text: "", setText: vi.fn(), loading: false, failed: false, error: notes.error }),
}));
vi.mock("@/lib/sessions", async (orig) => ({
  ...(await orig<typeof import("@/lib/sessions")>()),
  downloadText,
}));
vi.mock("@/components/LoginForm", () => ({ LoginForm: () => <div>login form</div> }));
vi.mock("@/components/NotesSection", () => ({ NotesSection: () => <div>notes section</div> }));
vi.mock("@/components/MarkdownField", () => ({
  MarkdownField: ({ value, onChange }: { value: string; onChange: (v: string) => void }) => (
    <textarea aria-label="Recap" value={value} onChange={(e) => onChange(e.target.value)} />
  ),
}));

const params = (mysteryId = "m1", sessionId = "s2") => {
  const value = { mysteryId, sessionId };
  return Object.assign(Promise.resolve(value), { status: "fulfilled", value }) as Promise<typeof value>;
};

const SESSION = { sessionNumber: 2, date: "2026-12-06", summary: "They fled the well.", transcript: "", playerNotes: "" };

function load(session: object | null = SESSION, opts: { mystery?: boolean } = {}) {
  fs.getDoc.mockImplementation(async (path: string) => {
    if (path === "mysteries/m1") {
      return opts.mystery === false
        ? { exists: () => false }
        : { exists: () => true, id: "m1", data: () => ({ title: "The Well", status: "active" }) };
    }
    return session ? { exists: () => true, id: "s2", data: () => session } : { exists: () => false };
  });
  fs.getDocs.mockResolvedValue({
    docs: [
      { id: "s1", data: () => ({ sessionNumber: 1 }) },
      { id: "s2", data: () => ({ sessionNumber: 2 }) },
      { id: "s3", data: () => ({ sessionNumber: 3 }) },
    ],
  });
}

const renderPage = () => render(<SessionDetailPage params={params()} />);

beforeEach(() => {
  Object.values(fs).forEach((m) => m.mockReset());
  [push, deleteSession, showToast, downloadText].forEach((m) => m.mockReset());
  fs.updateDoc.mockResolvedValue(undefined);
  deleteSession.mockResolvedValue(undefined);
  notes.error = "";
  auth.value = { role: "keeper", status: "authorized", user: { email: "k@example.com" } };
  load();
});

describe("SessionDetailPage", () => {
  it("shows the login form until authorized", () => {
    auth.value = { role: null, status: "unauthenticated", user: null };
    renderPage();
    expect(screen.getByText("login form")).toBeTruthy();
    expect(fs.getDoc).not.toHaveBeenCalled();
  });

  it("shows the session, its recap and links to the neighbouring sessions", async () => {
    renderPage();
    expect(await screen.findByRole("heading", { name: "Session 2" })).toBeTruthy();
    expect(screen.getByText("They fled the well.")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Session 1/ }).getAttribute("href")).toBe("/mysteries/m1/sessions/s1");
    expect(screen.getByRole("link", { name: /Session 3/ }).getAttribute("href")).toBe("/mysteries/m1/sessions/s3");
  });

  it("says so when the session does not exist", async () => {
    load(null);
    renderPage();
    expect(await screen.findByText("Session not found.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Back to Mysteries" }).getAttribute("href")).toBe("/mysteries");
  });

  it("shows the full error when loading fails", async () => {
    fs.getDoc.mockRejectedValue(new Error("permission-denied"));
    fs.getDocs.mockRejectedValue(new Error("permission-denied"));
    renderPage();
    expect(await screen.findByText("Could not load this session.")).toBeTruthy();
    expect(screen.getByText("permission-denied")).toBeTruthy();
  });

  it("shows an error loading the keeper notes", async () => {
    notes.error = "notes unreadable";
    renderPage();
    expect(await screen.findByText("notes unreadable")).toBeTruthy();
  });

  it("switches to the transcript and searches it", async () => {
    load({ ...SESSION, transcript: "Bea: hello\nCal: the well is dry", transcriptName: "s2.md" });
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: /Transcript/ }));
    expect(screen.getByText("s2.md")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Search transcript"), { target: { value: "dry" } });
    expect(screen.getByText("1 match")).toBeTruthy();
  });

  it("says when there is no transcript", async () => {
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: /Transcript/ }));
    expect(screen.getByText("No transcript uploaded for this session.")).toBeTruthy();
  });

  it("offers Edit and Delete to the keeper only", async () => {
    const { unmount } = renderPage();
    await screen.findByRole("heading", { name: "Session 2" });
    expect(screen.getByRole("button", { name: /Edit/ })).toBeTruthy();
    unmount();

    auth.value = { role: "player", status: "authorized", user: { email: "p@example.com" } };
    renderPage();
    await screen.findByRole("heading", { name: "Session 2" });
    expect(screen.queryByRole("button", { name: /Edit/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Delete/ })).toBeNull();
  });

  it("downloads the session as Markdown and confirms with a toast", async () => {
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: /Download/ }));
    expect(downloadText).toHaveBeenCalledWith(expect.stringContaining("2"), expect.stringContaining("They fled the well."));
    expect(showToast).toHaveBeenCalledWith("Session downloaded");
  });

  it("shows the error when the download fails", async () => {
    downloadText.mockImplementation(() => {
      throw new Error("blocked by browser");
    });
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: /Download/ }));
    expect(await screen.findByText("blocked by browser")).toBeTruthy();
  });

  it("deletes only after confirming, then returns to the mystery", async () => {
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: /Delete/ }));
    expect(deleteSession).not.toHaveBeenCalled();
    const dialog = screen.getByRole("alertdialog", { name: "Delete session 2" });
    expect(dialog.textContent).toContain("2026-12-06");
    fireEvent.click(within(dialog).getByRole("button", { name: "Delete session" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/mysteries/m1"));
    expect(deleteSession).toHaveBeenCalledWith("m1", "s2");
    expect(showToast).toHaveBeenCalledWith("Session deleted");
  });

  it("keeps the session when the delete is cancelled", async () => {
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: /Delete/ }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(deleteSession).not.toHaveBeenCalled();
  });
});

describe("EditSessionModal", () => {
  const openEdit = async () => {
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: /Edit/ }));
    return screen.getByRole("textbox", { name: "Recap" });
  };

  it("saves the changed fields and updates the page", async () => {
    const recap = await openEdit();
    fireEvent.change(recap, { target: { value: "A new recap." } });
    fireEvent.click(screen.getByRole("button", { name: /Save Changes/ }));
    await waitFor(() => expect(showToast).toHaveBeenCalledWith("Session saved"));
    expect(fs.updateDoc).toHaveBeenCalledWith("mysteries/m1/sessions/s2", {
      sessionNumber: 2,
      date: "2026-12-06",
      summary: "A new recap.",
    });
    expect(await screen.findByText("A new recap.")).toBeTruthy();
    expect(screen.queryByText("Edit Session")).toBeNull();
  });

  it("shows the full error and stays open when saving fails", async () => {
    fs.updateDoc.mockRejectedValue(new Error("quota exceeded"));
    await openEdit();
    fireEvent.click(screen.getByRole("button", { name: /Save Changes/ }));
    expect(await screen.findByText("quota exceeded")).toBeTruthy();
    expect(screen.getByText("Edit Session")).toBeTruthy();
    expect(showToast).not.toHaveBeenCalled();
  });

  it("closes straight away when nothing changed, and asks first when something did", async () => {
    const recap = await openEdit();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByText("Edit Session")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Edit/ }));
    fireEvent.change(screen.getByRole("textbox", { name: "Recap" }), { target: { value: "changed" } });
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("alertdialog", { name: "Discard changes" })).toBeTruthy();
    expect(recap).toBeTruthy();
  });

  it("stores a first transcript without asking", async () => {
    await openEdit();
    const file = new File(["Bea: hi"], "s2.md", { type: "text/markdown" });
    fireEvent.change(document.querySelector('input[type="file"]')!, { target: { files: [file] } });
    fireEvent.click(screen.getByRole("button", { name: /Save Changes/ }));
    await waitFor(() => expect(showToast).toHaveBeenCalledWith("Session saved"));
    expect(fs.updateDoc).toHaveBeenCalledWith(
      "mysteries/m1/sessions/s2",
      expect.objectContaining({ transcript: "Bea: hi", transcriptName: "s2.md" })
    );
  });

  it("confirms before replacing an existing transcript", async () => {
    load({ ...SESSION, transcript: "old", transcriptName: "old.md" });
    await openEdit();
    const file = new File(["new text"], "new.md", { type: "text/markdown" });
    fireEvent.change(document.querySelector('input[type="file"]')!, { target: { files: [file] } });
    fireEvent.click(screen.getByRole("button", { name: /Save Changes/ }));
    expect(fs.updateDoc).not.toHaveBeenCalled();
    const dialog = screen.getByRole("alertdialog", { name: "Replace transcript" });
    expect(dialog.textContent).toContain("old.md");
    expect(dialog.textContent).toContain("new.md");
    fireEvent.click(within(dialog).getByRole("button", { name: "Replace transcript" }));
    await waitFor(() => expect(showToast).toHaveBeenCalledWith("Session saved"));
    expect(fs.updateDoc).toHaveBeenCalledWith(
      "mysteries/m1/sessions/s2",
      expect.objectContaining({ transcript: "new text", transcriptName: "new.md" })
    );
  });

  it("shows the error when the transcript is refused", async () => {
    await openEdit();
    const file = new File([new Uint8Array(MAX_TRANSCRIPT_BYTES + 1)], "new.md");
    fireEvent.change(document.querySelector('input[type="file"]')!, { target: { files: [file] } });
    fireEvent.click(screen.getByRole("button", { name: /Save Changes/ }));
    expect(await screen.findByText(/new\.md is too large/)).toBeTruthy();
    expect(fs.updateDoc).not.toHaveBeenCalled();
  });
});
