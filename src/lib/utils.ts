import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

// Ported 1-to-1 from twttr-clone-central/src/lib/utils.ts
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
