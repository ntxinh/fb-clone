import PocketBase from "pocketbase";
import { PUBLIC_PB_URL } from "$env/static/public";

export const pb = new PocketBase(PUBLIC_PB_URL || "http://127.0.0.1:8090");

/** Absolute URL for a file stored on a record. Returns "" when no filename. */
export function fileUrl(record, filename, query = {}) {
  if (!filename) return "";
  return pb.files.getURL(record, filename, query);
}
