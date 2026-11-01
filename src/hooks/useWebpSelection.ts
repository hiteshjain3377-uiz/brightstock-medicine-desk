import { useEffect, useRef, useState } from "react";
import { IMAGE_LIMITS, imageDataUrl, prepareUploadedImage } from "@/lib/image-webp";

/** Preserve failed selections for retry; never permit sending the original format as a fallback. */
export function useWebpSelection(reportError: (message: string) => void) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const version = useRef(0);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; version.current++; }; }, []);
  const clear = () => { version.current++; setFile(null); setPreview(null); setBusy(false); };
  const select = async (source: File) => {
    const current = ++version.current;
    setFile(source); setPreview(null); setBusy(true);
    try {
      const converted = await prepareUploadedImage(source, { maxSourceBytes: IMAGE_LIMITS.ticket, maxOutputBytes: IMAGE_LIMITS.ticket });
      const url = await imageDataUrl(converted);
      if (mounted.current && version.current === current) { setFile(converted); setPreview(url); }
    } catch (error) {
      if (mounted.current && version.current === current) reportError(error instanceof Error ? error.message : "Could not convert the image.");
    } finally { if (mounted.current && version.current === current) setBusy(false); }
  };
  return { file, preview, busy, select, clear };
}