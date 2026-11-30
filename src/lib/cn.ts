import { clsx, type ClassValue } from "clsx";

export function cn(...clases: ClassValue[]) {
  return clsx(clases);
}
