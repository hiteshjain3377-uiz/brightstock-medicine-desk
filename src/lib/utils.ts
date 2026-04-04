import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Convert markdown-style bold markers (**text**) to HTML <strong> tags, or strip if no pairs */
export function cleanName(name: string): string {
  return name.replace(/\*\*/g, "").trim();
}

/** Convert **bold** markdown in name to HTML string for dangerouslySetInnerHTML */
export function boldName(name: string): string {
  return name.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>').trim();
}
