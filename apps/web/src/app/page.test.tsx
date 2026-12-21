import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import HomePage from "./page";

const getDocs = vi.hoisted(() => vi.fn());
const loadOverrides = vi.hoisted(() => vi.fn());
const auth = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));
const rollFeedProps = vi.hoisted(() => vi.fn());

vi.mock("@/lib/firebase", () => ({ db: {} }));
vi.mock("firebase/firestore", () => ({
  collection: (_db: unknown, ...p: string[]) => p.join("/"),
  query: (path: string) => path,
  orderBy: vi.fn(),
  onSnapshot: (_q: unknown, next: (s: unknown) => void, fail: (e: Error) => void) => {
    getDocs().then(next, fail);
    return vi.fn();
  },
}));
vi.mock("@/lib/auth", () => ({ useAuth: () => auth.value }));
vi.mock("@/lib/playbookOptionsStore", () => ({ loadPlaybookOptionOverrides: loadOverrides }));
vi.mock("@/components/LoginForm", () => ({ LoginForm: () => <div>login form</div> }));
vi.mock("@/components/CurrentMystery", () => ({ CurrentMystery: () => null }));
vi.mock("@/components/RollFeed", () => ({
  RollFeed: (props: { mine?: string }) => {
    rollFeedProps(props);
    return <div>roll feed</div>;
  },
}));
vi.mock("@/components/HunterCard", () => ({
  HunterCard: ({ hunter }: { hunter: { name: string } }) => <div>card {hunter.name}</div>,
}));
vi.mock("@/components/CreateHunterModal", () => ({
  CreateHunterModal: ({ onClose, onCreate }: { onClose: () => void; onCreate: (h: unknown) => void }) => (
    <div>
      create modal
      <button onClick={() => onCreate({ id: "h9", name: "Aaron", playbook: "Chosen", playedBy: "" })}>make</button>
      <button onClick={onClose}>close modal</button>
    </div>
  ),
}));

const hunter = (id: string, name: string, extra: object = {}) => ({
  id,
  data: () => ({ name, playbook: "Chosen", playedBy: "Sam", ...extra }),
});

beforeEach(() => {
  getDocs.mockReset();
  loadOverrides.mockReset().mockResolvedValue({});
  rollFeedProps.mockReset();
  auth.value = { role: "keeper", status: "authorized", user: { email: "Keeper@Example.com" } };
});

describe("HomePage", () => {
  it("shows the login form until authorized", () => {
    auth.value = { role: null, status: "unauthenticated", user: null };
    render(<HomePage />);
    expect(screen.getByText("login form")).toBeTruthy();
    expect(getDocs).not.toHaveBeenCalled();
  });

  it("lists active hunters and hides archived ones", async () => {
    getDocs.mockResolvedValue({ docs: [hunter("h1", "Bea"), hunter("h2", "Old Cal", { archived: true })] });
    render(<HomePage />);
    expect(await screen.findByText("card Bea")).toBeTruthy();
    expect(screen.queryByText("card Old Cal")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Show archived (1)" }));
    expect(screen.getByText("card Old Cal")).toBeTruthy();
    expect(screen.queryByText("card Bea")).toBeNull();
  });

  it("shows the keeper the whole roll feed and a player only their own", async () => {
    getDocs.mockResolvedValue({ docs: [hunter("h1", "Bea")] });
    const { unmount } = render(<HomePage />);
    await screen.findByText("card Bea");
    expect(rollFeedProps).toHaveBeenLastCalledWith({});
    unmount();

    auth.value = { role: "player", status: "authorized", user: { email: "Sam@Example.com" } };
    render(<HomePage />);
    await screen.findByText("card Bea");
    expect(rollFeedProps).toHaveBeenLastCalledWith({ mine: "sam@example.com" });
  });

  it("searches only once there is more than one hunter", async () => {
    getDocs.mockResolvedValue({ docs: [hunter("h1", "Bea")] });
    const { unmount } = render(<HomePage />);
    await screen.findByText("card Bea");
    expect(screen.queryByLabelText("Search hunters")).toBeNull();
    unmount();

    getDocs.mockResolvedValue({ docs: [hunter("h1", "Bea"), hunter("h2", "Cal")] });
    render(<HomePage />);
    fireEvent.change(await screen.findByLabelText("Search hunters"), { target: { value: "cal" } });
    expect(screen.queryByText("card Bea")).toBeNull();
    expect(screen.getByText("card Cal")).toBeTruthy();
  });

  it("tells the keeper how to start when there are no hunters", async () => {
    getDocs.mockResolvedValue({ docs: [] });
    render(<HomePage />);
    expect(await screen.findByText("No active hunters.")).toBeTruthy();
    expect(screen.getByText("Create your first hunter or run the seed script.")).toBeTruthy();
  });

  it("shows the full error when loading fails", async () => {
    getDocs.mockRejectedValue(new Error("permission-denied"));
    render(<HomePage />);
    expect(await screen.findByText("permission-denied")).toBeTruthy();
    expect(screen.getByText("Could not load hunters.")).toBeTruthy();
    expect(screen.queryByText(/seed script/)).toBeNull();
  });

  it("adds a newly created hunter in name order", async () => {
    getDocs.mockResolvedValue({ docs: [hunter("h1", "Bea")] });
    render(<HomePage />);
    await screen.findByText("card Bea");
    fireEvent.click(screen.getByRole("button", { name: /New Hunter/ }));
    fireEvent.click(screen.getByText("make"));
    const cards = screen.getAllByText(/^card /).map((n) => n.textContent);
    expect(cards).toEqual(["card Aaron", "card Bea"]);
    fireEvent.click(screen.getByText("close modal"));
    expect(screen.queryByText("create modal")).toBeNull();
  });
});
