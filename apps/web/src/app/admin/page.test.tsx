import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AdminPage from "./page";
import { useAuth } from "@/lib/auth";

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(),
}));

const getDocsMock = vi.fn();
const setDocMock = vi.fn();
const deleteDocMock = vi.fn();
const updateDocMock = vi.fn();
const batchSetMock = vi.fn();
const batchDeleteMock = vi.fn();
const batchCommitMock = vi.fn();

vi.mock("firebase/firestore", () => ({
  collection: vi.fn((_db, ...segments) => segments.join("/")),
  doc: vi.fn((_db, ...segments) => segments.join("/")),
  getDocs: (...args: unknown[]) => getDocsMock(...args),
  setDoc: (...args: unknown[]) => setDocMock(...args),
  deleteDoc: (...args: unknown[]) => deleteDocMock(...args),
  updateDoc: (...args: unknown[]) => updateDocMock(...args),
  writeBatch: () => ({ set: batchSetMock, delete: batchDeleteMock, commit: batchCommitMock }),
  arrayUnion: (value: string) => ({ union: value }),
  arrayRemove: (value: string) => ({ remove: value }),
  orderBy: vi.fn(),
  query: vi.fn((...args: unknown[]) => args),
}));

vi.mock("@/lib/firebase", () => ({ db: {} }));

const mockedUseAuth = vi.mocked(useAuth);

function grantsSnap(rows: { id: string; role: string; name?: string }[]) {
  return {
    docs: rows.map((r) => ({
      id: r.id,
      data: () => ({ email: r.id, role: r.role, addedAt: 0, addedBy: "x", name: r.name }),
    })),
  };
}

function asKeeper() {
  mockedUseAuth.mockReturnValue({
    user: { email: "keeper@example.com" } as never,
    role: "keeper",
    status: "authorized",
    error: "",
    signIn: vi.fn(),
    logout: vi.fn(),
  });
}

function mockData({ grants = [], requests = [], hunters = [] }: {
  grants?: { id: string; role: string; name?: string }[];
  requests?: { email: string; name: string }[];
  hunters?: { id: string; name: string; playerEmails: string[] }[];
}) {
  getDocsMock.mockImplementation((arg: unknown) => {
    const path = Array.isArray(arg) ? arg[0] : arg;
    if (path === "grants") return Promise.resolve(grantsSnap(grants));
    if (path === "accessRequests")
      return Promise.resolve({ docs: requests.map((r) => ({ id: r.email, data: () => ({ ...r, requestedAt: 0 }) })) });
    if (path === "hunters")
      return Promise.resolve({ docs: hunters.map(({ id, ...h }) => ({ id, data: () => h })) });
    return Promise.resolve({ docs: [] });
  });
}

describe("AdminPage", () => {
  beforeEach(() => {
    mockedUseAuth.mockReset();
    getDocsMock.mockReset();
    setDocMock.mockReset();
    deleteDocMock.mockReset();
    updateDocMock.mockReset();
    batchSetMock.mockReset();
    batchDeleteMock.mockReset();
    batchCommitMock.mockReset();
    getDocsMock.mockResolvedValue(grantsSnap([]));
    setDocMock.mockResolvedValue(undefined);
    updateDocMock.mockResolvedValue(undefined);
  });

  it("redirects non-authorized users to the login form", () => {
    mockedUseAuth.mockReturnValue({
      user: null,
      role: null,
      status: "signed-out",
      error: "",
      signIn: vi.fn(),
      logout: vi.fn(),
    });
    render(<AdminPage />);
    expect(screen.getByRole("button", { name: /sign in with google/i })).toBeInTheDocument();
  });

  it("shows an access-denied message for players", () => {
    mockedUseAuth.mockReturnValue({
      user: { email: "player@example.com" } as never,
      role: "player",
      status: "authorized",
      error: "",
      signIn: vi.fn(),
      logout: vi.fn(),
    });
    render(<AdminPage />);
    expect(screen.getByText(/keeper/i)).toBeInTheDocument();
  });

  it("lists existing grants for the keeper", async () => {
    getDocsMock.mockResolvedValue(
      grantsSnap([
        { id: "a@example.com", role: "keeper" },
        { id: "b@example.com", role: "player" },
      ])
    );
    mockedUseAuth.mockReturnValue({
      user: { email: "keeper@example.com" } as never,
      role: "keeper",
      status: "authorized",
      error: "",
      signIn: vi.fn(),
      logout: vi.fn(),
    });
    render(<AdminPage />);
    await waitFor(() => expect(screen.getByText("a@example.com")).toBeInTheDocument());
    expect(screen.getByText("b@example.com")).toBeInTheDocument();
  });

  it("shows a granted player's name instead of their email when known", async () => {
    mockData({ grants: [{ id: "a@example.com", role: "keeper", name: "Ada Keeper" }] });
    mockedUseAuth.mockReturnValue({
      user: { email: "keeper@example.com" } as never,
      role: "keeper",
      status: "authorized",
      error: "",
      signIn: vi.fn(),
      logout: vi.fn(),
    });
    render(<AdminPage />);
    await waitFor(() => expect(screen.getByText("Ada Keeper")).toBeInTheDocument());
    expect(screen.queryByText("a@example.com")).not.toBeInTheDocument();
  });

  it("has no manual email entry", async () => {
    asKeeper();
    render(<AdminPage />);
    await waitFor(() => expect(screen.getByText(/nobody is waiting/i)).toBeInTheDocument());
    expect(screen.queryByLabelText(/email/i)).not.toBeInTheDocument();
  });

  it("approves a waiting person, creating the grant and clearing the request", async () => {
    mockData({ requests: [{ email: "new@example.com", name: "New Person" }] });
    asKeeper();
    render(<AdminPage />);
    await userEvent.click(await screen.findByRole("button", { name: "Approve new@example.com" }));
    expect(batchSetMock).toHaveBeenCalledWith(
      "grants/new@example.com",
      expect.objectContaining({ email: "new@example.com", role: "player", name: "New Person", addedBy: "keeper@example.com" })
    );
    expect(batchDeleteMock).toHaveBeenCalledWith("accessRequests/new@example.com");
    expect(batchCommitMock).toHaveBeenCalled();
  });

  it("asks before dismissing a request", async () => {
    mockData({ requests: [{ email: "new@example.com", name: "New Person" }] });
    asKeeper();
    render(<AdminPage />);
    await userEvent.click(await screen.findByRole("button", { name: "Dismiss request from new@example.com" }));
    expect(deleteDocMock).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Dismiss request" }));
    expect(deleteDocMock).toHaveBeenCalledWith("accessRequests/new@example.com");
  });

  it("won't let a keeper remove their own access", async () => {
    mockData({ grants: [{ id: "keeper@example.com", role: "keeper" }, { id: "k2@example.com", role: "keeper" }] });
    asKeeper();
    render(<AdminPage />);
    const own = await screen.findByRole("button", { name: "Remove access for keeper@example.com" });
    expect(own).toBeDisabled();
    expect(own).toHaveAttribute("title", "You can't remove your own access.");
    expect(screen.getByRole("button", { name: "Remove access for k2@example.com" })).toBeEnabled();
  });

  it("asks before removing access", async () => {
    mockData({ grants: [{ id: "steve@example.com", role: "player" }] });
    asKeeper();
    render(<AdminPage />);
    await userEvent.click(await screen.findByRole("button", { name: "Remove access for steve@example.com" }));
    expect(deleteDocMock).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Remove access" }));
    expect(deleteDocMock).toHaveBeenCalledWith("grants/steve@example.com");
  });

  it("assigns several hunters to one user, and confirms before unassigning", async () => {
    mockData({
      grants: [{ id: "steve@example.com", role: "player" }],
      hunters: [
        { id: "h1", name: "Alma", playerEmails: ["steve@example.com"] },
        { id: "h2", name: "Boone", playerEmails: [] },
      ],
    });
    asKeeper();
    render(<AdminPage />);

    await userEvent.selectOptions(await screen.findByLabelText("Assign a hunter to steve@example.com"), "h2");
    expect(updateDocMock).toHaveBeenCalledWith("hunters/h2", { playerEmails: { union: "steve@example.com" } });

    await userEvent.click(screen.getByRole("button", { name: "Unassign Alma from steve@example.com" }));
    expect(updateDocMock).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByRole("button", { name: "Unassign" }));
    expect(updateDocMock).toHaveBeenCalledWith("hunters/h1", { playerEmails: { remove: "steve@example.com" } });
  });

  it("lets the keeper edit an existing grant's name inline", async () => {
    mockData({ grants: [{ id: "steve@example.com", role: "player" }] });
    mockedUseAuth.mockReturnValue({
      user: { email: "keeper@example.com" } as never,
      role: "keeper",
      status: "authorized",
      error: "",
      signIn: vi.fn(),
      logout: vi.fn(),
    });
    render(<AdminPage />);
    await waitFor(() => expect(screen.getByText("steve@example.com")).toBeInTheDocument());

    await userEvent.click(screen.getByRole("button", { name: /edit name for steve@example.com/i }));
    const nameInput = screen.getByLabelText(/edit name/i);
    await userEvent.type(nameInput, "Steve Smith");
    await userEvent.click(screen.getByRole("button", { name: /^save$/i }));

    await waitFor(() => expect(updateDocMock).toHaveBeenCalled());
    expect(updateDocMock).toHaveBeenCalledWith("grants/steve@example.com", {
      name: "Steve Smith",
      nameSetByKeeper: true,
    });
  });

  it("unlocks the name when the keeper clears it via inline edit", async () => {
    mockData({ grants: [{ id: "steve@example.com", role: "player", name: "Steve Smith" }] });
    mockedUseAuth.mockReturnValue({
      user: { email: "keeper@example.com" } as never,
      role: "keeper",
      status: "authorized",
      error: "",
      signIn: vi.fn(),
      logout: vi.fn(),
    });
    render(<AdminPage />);
    await waitFor(() => expect(screen.getByText("Steve Smith")).toBeInTheDocument());

    await userEvent.click(screen.getByRole("button", { name: /edit name for steve@example.com/i }));
    const nameInput = screen.getByLabelText(/edit name/i);
    await userEvent.clear(nameInput);
    await userEvent.click(screen.getByRole("button", { name: /^save$/i }));

    await waitFor(() => expect(updateDocMock).toHaveBeenCalled());
    expect(updateDocMock).toHaveBeenCalledWith("grants/steve@example.com", {
      name: "",
      nameSetByKeeper: false,
    });
  });

  it("loads the built-in default sections for a playbook as editable JSON", async () => {
    mockedUseAuth.mockReturnValue({
      user: { email: "keeper@example.com" } as never,
      role: "keeper",
      status: "authorized",
      error: "",
      signIn: vi.fn(),
      logout: vi.fn(),
    });
    render(<AdminPage />);
    await userEvent.selectOptions(screen.getByLabelText(/playbook/i), "Chosen");
    await userEvent.click(screen.getByRole("button", { name: "Edit JSON" }));

    await waitFor(() => expect((screen.getByLabelText(/sections json/i) as HTMLTextAreaElement).value).toContain('"fate"'));
  });

  it("saves edited JSON as an override for that playbook's slug", async () => {
    mockedUseAuth.mockReturnValue({
      user: { email: "keeper@example.com" } as never,
      role: "keeper",
      status: "authorized",
      error: "",
      signIn: vi.fn(),
      logout: vi.fn(),
    });
    render(<AdminPage />);
    await userEvent.selectOptions(screen.getByLabelText(/playbook/i), "Chosen");
    await userEvent.click(screen.getByRole("button", { name: "Edit JSON" }));
    await waitFor(() => expect((screen.getByLabelText(/sections json/i) as HTMLTextAreaElement).value).toContain('"fate"'));

    const textarea = screen.getByLabelText(/sections json/i);
    fireEvent.change(textarea, { target: { value: "[]" } });
    await userEvent.click(screen.getByRole("button", { name: /save sections/i }));

    await waitFor(() => expect(setDocMock).toHaveBeenCalledWith("playbookOptionOverrides/chosen", { sections: [] }));
  });

  it("shows the exact JSON parse error instead of a vague message when saving invalid JSON", async () => {
    mockedUseAuth.mockReturnValue({
      user: { email: "keeper@example.com" } as never,
      role: "keeper",
      status: "authorized",
      error: "",
      signIn: vi.fn(),
      logout: vi.fn(),
    });
    render(<AdminPage />);
    await userEvent.selectOptions(screen.getByLabelText(/playbook/i), "Chosen");
    await userEvent.click(screen.getByRole("button", { name: "Edit JSON" }));
    await waitFor(() => expect((screen.getByLabelText(/sections json/i) as HTMLTextAreaElement).value).toContain('"fate"'));

    const textarea = screen.getByLabelText(/sections json/i);
    fireEvent.change(textarea, { target: { value: "{not json" } });
    await userEvent.click(screen.getByRole("button", { name: /save sections/i }));

    expect(setDocMock).not.toHaveBeenCalled();
    expect(screen.getByText(/Invalid JSON/i)).toBeInTheDocument();
  });

  it("resets a playbook's sections back to the built-in default", async () => {
    getDocsMock.mockImplementation((arg: unknown) => {
      if (typeof arg === "string" && arg.includes("playbookOptionOverrides")) {
        return Promise.resolve({
          docs: [{ id: "chosen", data: () => ({ sections: [{ key: "custom", label: "Custom", kind: "fields", fields: [] }] }) }],
        });
      }
      return Promise.resolve(grantsSnap([]));
    });
    mockedUseAuth.mockReturnValue({
      user: { email: "keeper@example.com" } as never,
      role: "keeper",
      status: "authorized",
      error: "",
      signIn: vi.fn(),
      logout: vi.fn(),
    });
    render(<AdminPage />);
    await userEvent.selectOptions(screen.getByLabelText(/playbook/i), "Chosen");
    await userEvent.click(screen.getByRole("button", { name: "Edit JSON" }));
    await waitFor(() => expect((screen.getByLabelText(/sections json/i) as HTMLTextAreaElement).value).toContain('"custom"'));

    await userEvent.click(screen.getByRole("button", { name: /reset to default/i }));

    expect(deleteDocMock).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Reset sections" }));

    await waitFor(() => expect(deleteDocMock).toHaveBeenCalledWith("playbookOptionOverrides/chosen"));
    await waitFor(() => expect((screen.getByLabelText(/sections json/i) as HTMLTextAreaElement).value).toContain('"fate"'));
  });

  it("surfaces the full error message when loading grants fails", async () => {
    getDocsMock.mockRejectedValue(new Error("permission denied on grants"));
    mockedUseAuth.mockReturnValue({
      user: { email: "keeper@example.com" } as never,
      role: "keeper",
      status: "authorized",
      error: "",
      signIn: vi.fn(),
      logout: vi.fn(),
    });
    render(<AdminPage />);
    await waitFor(() =>
      expect(screen.getAllByText("permission denied on grants").length).toBeGreaterThan(0)
    );
  });

  it("lets a second user be assigned a hunter someone else already has", async () => {
    mockData({
      grants: [{ id: "amy@example.com", role: "player" }],
      hunters: [{ id: "h1", name: "Alma", playerEmails: ["steve@example.com"] }],
    });
    asKeeper();
    render(<AdminPage />);
    await userEvent.selectOptions(await screen.findByLabelText("Assign a hunter to amy@example.com"), "h1");
    expect(updateDocMock).toHaveBeenCalledWith("hunters/h1", { playerEmails: { union: "amy@example.com" } });
  });

  it("shows a playbook as UI by default, and previews unsaved JSON edits", async () => {
    asKeeper();
    render(<AdminPage />);
    await userEvent.selectOptions(screen.getByLabelText(/playbook/i), "Chosen");
    expect(screen.queryByLabelText(/sections json/i)).not.toBeInTheDocument();
    expect(screen.getByLabelText(/how you found out/i)).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Edit JSON" }));
    fireEvent.change(screen.getByLabelText(/sections json/i), {
      target: { value: JSON.stringify([{ key: "a", label: "My Section", kind: "fields", fields: [] }]) },
    });
    await userEvent.click(screen.getByRole("button", { name: "View UI" }));
    expect(screen.getByText("My Section")).toBeInTheDocument();
    expect(setDocMock).not.toHaveBeenCalled();
  });

  it("explains why JSON with the wrong shape can't be shown or saved", async () => {
    asKeeper();
    render(<AdminPage />);
    await userEvent.click(screen.getByRole("button", { name: "Edit JSON" }));
    fireEvent.change(screen.getByLabelText(/sections json/i), { target: { value: '[{"key":"a"}]' } });
    await userEvent.click(screen.getByRole("button", { name: /save sections/i }));
    expect(screen.getByText(/section 1 needs/i)).toBeInTheDocument();
    expect(setDocMock).not.toHaveBeenCalled();
  });
});
