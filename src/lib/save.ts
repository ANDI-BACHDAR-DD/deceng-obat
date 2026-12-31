"use client";

/** Hands a file to the browser's own download. Nothing is sent anywhere. */
export function saveBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
export const fileName = (...parts: string[]): string => parts.join("-").toLowerCase().normalize("NFKD").replace(/[^a-z0-9.]+/g, "-").replace(/^-+|-+$/g, "").replace(/-+\./g, ".");

/** Opens the share sheet of a phone. False when there is none, so that the caller can save the file instead. */
export async function shareFile(blob: Blob, name: string): Promise<boolean> {
  const files = [new File([blob], name, { type: blob.type })];
  if (!navigator.canShare?.({ files })) return false;
  try {
    await navigator.share({ files });
  } catch (problem) {
    // Closing the sheet is an answer, and no reason for a download that nobody asked for.
    if (!(problem instanceof DOMException) || problem.name !== "AbortError") return false;
  }
  return true;
}
