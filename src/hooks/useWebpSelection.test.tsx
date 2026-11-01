import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({ convert: vi.fn(), data: vi.fn() }));
vi.mock("@/lib/image-webp", () => ({ IMAGE_LIMITS: { ticket: 5242880 }, prepareUploadedImage: state.convert, imageDataUrl: state.data }));
import { useWebpSelection } from "./useWebpSelection";
beforeEach(() => { state.convert.mockReset(); state.data.mockReset(); });
it("retains the selected file after a failed conversion and retries successfully", async () => {
  const source = new File(["source"], "source.png"), converted = new File(["webp"], "source.webp", { type: "image/webp" });
  state.convert.mockRejectedValueOnce(new Error("Conversion failed")).mockResolvedValueOnce(converted);
  state.data.mockResolvedValue("data:image/webp;base64,test");
  const report = vi.fn(); const { result } = renderHook(() => useWebpSelection(report));
  await act(() => result.current.select(source));
  expect(result.current.file).toBe(source); expect(result.current.preview).toBeNull(); expect(report).toHaveBeenCalledWith("Conversion failed");
  await act(() => result.current.select(source));
  expect(result.current.file).toBe(converted); expect(result.current.preview).toBe("data:image/webp;base64,test");
  expect(result.current.busy).toBe(false);
});
it("a removed attachment cannot reappear when a previous conversion finishes", async () => {
  let finish: ((value: File) => void) | undefined;
  state.convert.mockImplementation(() => new Promise<File>(resolve => { finish = resolve; }));
  state.data.mockResolvedValue("data:image/webp;base64,test");
  const { result } = renderHook(() => useWebpSelection(vi.fn()));
  let work: Promise<void> | undefined;
  act(() => { work = result.current.select(new File(["x"], "x.png")); });
  await waitFor(() => expect(result.current.busy).toBe(true));
  act(() => result.current.clear());
  await act(async () => { finish?.(new File(["webp"], "x.webp")); await work; });
  expect(result.current.file).toBeNull(); expect(result.current.preview).toBeNull();
});