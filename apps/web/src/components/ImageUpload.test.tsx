import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { ImageUpload } from "./ImageUpload";

const updateDoc = vi.hoisted(() => vi.fn());
const compress = vi.hoisted(() => vi.fn());
const showToast = vi.hoisted(() => vi.fn());

vi.mock("@/lib/firebase", () => ({ db: {} }));
vi.mock("firebase/firestore", () => ({
  doc: (_db: unknown, ...p: string[]) => p.join("/"),
  updateDoc,
}));
vi.mock("browser-image-compression", () => ({ default: compress }));
vi.mock("@/lib/toast", () => ({ showToast }));

const picture = () => new File(["pixels"], "me.png", { type: "image/png" });

function pick(container: HTMLElement) {
  fireEvent.change(container.querySelector('input[type="file"]')!, { target: { files: [picture()] } });
}

beforeEach(() => {
  updateDoc.mockReset().mockResolvedValue(undefined);
  compress.mockReset().mockImplementation(async (f: File) => f);
  showToast.mockReset();
});

describe("ImageUpload", () => {
  it("compresses the chosen picture and previews it before saving", async () => {
    const { container } = render(<ImageUpload hunterId="h1" onUploaded={vi.fn()} />);
    pick(container);
    const img = await screen.findByAltText("Preview");
    expect(img.getAttribute("src")).toMatch(/^data:image\/png;base64,/);
    expect(compress).toHaveBeenCalledWith(expect.any(File), expect.objectContaining({ maxWidthOrHeight: 600 }));
    expect(screen.getByRole("button", { name: /Save Image/ })).toBeTruthy();
    expect(screen.queryByText(/permanently replaces/)).toBeNull();
  });

  it("saves the picture to the hunter and reports it", async () => {
    const onUploaded = vi.fn();
    const { container } = render(<ImageUpload hunterId="h1" onUploaded={onUploaded} />);
    pick(container);
    await screen.findByAltText("Preview");
    fireEvent.click(screen.getByRole("button", { name: /Save Image/ }));
    await waitFor(() => expect(showToast).toHaveBeenCalledWith("Image saved"));
    expect(updateDoc).toHaveBeenCalledWith("hunters/h1", { imageData: expect.stringMatching(/^data:image\/png/) });
    expect(onUploaded).toHaveBeenCalledWith(expect.stringMatching(/^data:image\/png/));
    expect(screen.queryByAltText("Preview")).toBeNull();
  });

  it("warns that a new picture permanently replaces the current one", async () => {
    const { container } = render(<ImageUpload hunterId="h1" hasImage onUploaded={vi.fn()} />);
    pick(container);
    await screen.findByAltText("Preview");
    expect(screen.getByText("This permanently replaces the current portrait.")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Replace Image/ })).toBeTruthy();
  });

  it("drops the preview when cancelled, saving nothing", async () => {
    const { container } = render(<ImageUpload hunterId="h1" onUploaded={vi.fn()} />);
    pick(container);
    await screen.findByAltText("Preview");
    fireEvent.click(screen.getByText("Upload Hunter Image").nextElementSibling!);
    expect(screen.queryByAltText("Preview")).toBeNull();
    expect(updateDoc).not.toHaveBeenCalled();
  });

  it("shows the full error when the picture can't be processed", async () => {
    compress.mockRejectedValue(new Error("not an image"));
    const { container } = render(<ImageUpload hunterId="h1" onUploaded={vi.fn()} />);
    pick(container);
    expect(await screen.findByText("Failed to process image: not an image")).toBeTruthy();
    expect(screen.queryByAltText("Preview")).toBeNull();
  });

  it("keeps the preview and shows the error when saving fails", async () => {
    updateDoc.mockRejectedValue(new Error("document too large"));
    const onUploaded = vi.fn();
    const { container } = render(<ImageUpload hunterId="h1" onUploaded={onUploaded} />);
    pick(container);
    await screen.findByAltText("Preview");
    fireEvent.click(screen.getByRole("button", { name: /Save Image/ }));
    expect(await screen.findByText("document too large")).toBeTruthy();
    expect(screen.getByAltText("Preview")).toBeTruthy();
    expect(onUploaded).not.toHaveBeenCalled();
    expect(showToast).not.toHaveBeenCalled();
  });

  it("does nothing when the file dialog is dismissed without a file", () => {
    const { container } = render(<ImageUpload hunterId="h1" onUploaded={vi.fn()} />);
    fireEvent.change(container.querySelector('input[type="file"]')!, { target: { files: [] } });
    expect(compress).not.toHaveBeenCalled();
  });
});
