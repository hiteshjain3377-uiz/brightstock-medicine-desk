import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup } from "@testing-library/react";
import { CameraBarcodeScanner } from "./CameraBarcodeScanner";

const camera = vi.hoisted(() => ({ instances: [] as any[], startGate: null as Promise<void> | null }));
vi.mock("html5-qrcode", () => ({
  Html5QrcodeSupportedFormats: {},
  Html5Qrcode: class {
    isScanning = false;
    detected?: (text: string) => void;
    regionId: string;
    constructor(id: string) { this.regionId = id; camera.instances.push(this); }
    start = vi.fn(async (_constraints, _config, callback) => {
      this.detected = callback;
      if (camera.startGate) await camera.startGate;
      this.isScanning = true;
    });
    stop = vi.fn(async () => { this.isScanning = false; });
    clear = vi.fn();
    scanFile = vi.fn(async () => "8901234567890");
  },
}));

beforeEach(() => {
  camera.instances = [];
  camera.startGate = null;
  Object.defineProperty(window, "isSecureContext", { configurable: true, value: true });
  Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getUserMedia: vi.fn() } });
});
afterEach(cleanup);

describe("POS camera lifecycle", () => {
  it("uses a distinct mounted region for every scanner", async () => {
    const first = render(<CameraBarcodeScanner open onOpenChange={vi.fn()} onDetected={vi.fn()} />);
    await waitFor(() => expect(camera.instances).toHaveLength(1));
    first.unmount();
    await waitFor(() => expect(camera.instances[0].clear).toHaveBeenCalled());
    render(<CameraBarcodeScanner open onOpenChange={vi.fn()} onDetected={vi.fn()} />);
    await waitFor(() => expect(camera.instances).toHaveLength(2));
    expect(camera.instances[0].regionId).not.toBe(camera.instances[1].regionId);
  });

  it("stops a camera that finishes starting after close and ignores its detections", async () => {
    let resolveStart: (() => void) | undefined;
    camera.startGate = new Promise<void>(resolve => { resolveStart = resolve; });
    const onDetected = vi.fn();
    const view = render(<CameraBarcodeScanner open onOpenChange={vi.fn()} onDetected={onDetected} />);
    await waitFor(() => expect(camera.instances).toHaveLength(1));
    const scanner = camera.instances[0];
    view.rerender(<CameraBarcodeScanner open={false} onOpenChange={vi.fn()} onDetected={onDetected} />);
    await act(async () => { resolveStart?.(); });
    await waitFor(() => expect(scanner.stop).toHaveBeenCalledTimes(1));
    act(() => scanner.detected?.("8901234567890"));
    expect(onDetected).not.toHaveBeenCalled();
    expect(scanner.clear).toHaveBeenCalledTimes(1);
  });

  it("suppresses duplicate video frames while permitting subsequent physical scans", async () => {
    const onDetected = vi.fn();
    render(<CameraBarcodeScanner open onOpenChange={vi.fn()} onDetected={onDetected} />);
    await waitFor(() => expect(camera.instances[0]?.isScanning).toBe(true));
    const time = vi.spyOn(Date, "now");
    time.mockReturnValue(2000);
    act(() => { camera.instances[0].detected("1234"); camera.instances[0].detected("1234"); });
    expect(onDetected).toHaveBeenCalledTimes(1);
    time.mockReturnValue(3600);
    act(() => camera.instances[0].detected("1234"));
    expect(onDetected).toHaveBeenCalledTimes(2);
    time.mockRestore();
  });

  it("stops live scanning before decoding a captured photo and sends it to checkout", async () => {
    const onDetected = vi.fn();
    render(<CameraBarcodeScanner open onOpenChange={vi.fn()} onDetected={onDetected} />);
    await waitFor(() => expect(camera.instances[0]?.isScanning).toBe(true));
    fireEvent.change(screen.getByLabelText("Barcode photo"), { target: { files: [new File(["photo"], "barcode.jpg", { type: "image/jpeg" })] } });
    await waitFor(() => expect(onDetected).toHaveBeenCalledWith("8901234567890"));
    expect(camera.instances[0].stop).toHaveBeenCalledTimes(1);
    expect(camera.instances[0].scanFile).toHaveBeenCalledTimes(1);
  });
});