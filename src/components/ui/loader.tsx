import { useEffect, useRef, type HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

interface LoaderProps extends HTMLAttributes<HTMLDivElement> {
  size?: "sm" | "default" | "lg";
}

/** Lightweight dithered sphere, rendered only while its upload is active. */
export function Loader({ size = "default", className, ...props }: LoaderProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let lastPaint = 0;
    const paint = (time: number) => {
      if (time - lastPaint >= 40 || lastPaint === 0) {
        lastPaint = time;
        context.clearRect(0, 0, 160, 160);
        const colour = getComputedStyle(canvas).color;
        context.fillStyle = colour;
        const phase = media.matches ? 0 : time / 1300;
        const lightX = Math.sin(phase) * 0.45 - 0.2;
        const lightY = -0.55;
        for (let y = 22; y < 138; y += 2) {
          for (let x = 22; x < 138; x += 2) {
            const nx = (x - 80) / 54;
            const ny = (y - 80) / 54;
            const radius = nx * nx + ny * ny;
            if (radius >= 1) continue;
            const z = Math.sqrt(1 - radius);
            const light = Math.max(0, nx * lightX + ny * lightY + z * 0.65);
            const fade = Math.pow(Math.max(0, 1 - (ny + 1) / 2), 1.25);
            context.globalAlpha = Math.min(1, (0.2 + light * 0.8) * fade * Math.min(1, z * 4));
            context.fillRect(x, y, 1.35, 1.35);
          }
        }
        context.globalAlpha = 1;
      }
      if (!media.matches) frame = requestAnimationFrame(paint);
    };
    const restart = () => {
      cancelAnimationFrame(frame);
      lastPaint = 0;
      frame = requestAnimationFrame(paint);
    };
    restart();
    media.addEventListener("change", restart);
    return () => {
      cancelAnimationFrame(frame);
      media.removeEventListener("change", restart);
    };
  }, []);

  return (
    <div
      role="status"
      aria-label="Uploading"
      {...props}
      className={cn("salezy-upload-loader shrink-0 text-primary", {
        "h-6 w-6": size === "sm",
        "h-20 w-20": size === "default",
        "h-[120px] w-[120px]": size === "lg",
      }, className)}
    >
      <canvas ref={canvasRef} width={160} height={160} aria-hidden="true" className="h-full w-full" />
    </div>
  );
}