import "server-only";
import { files } from "@/db/schema";
import type { Tx } from "@/db";
import { ActionError } from "./session";

const MAX_BYTES = 2 * 1024 * 1024;

function sniff(buf: Buffer): string | null {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (buf.length > 12 && buf.subarray(0, 4).toString() === "RIFF" && buf.subarray(8, 12).toString() === "WEBP") return "image/webp";
  return null;
}

/**
 * Stores an uploaded photo and returns its id, or null when no file was chosen.
 * Only real JPEG, PNG or WebP images up to 2 MB are accepted; the type is read
 * from the file's bytes, not trusted from the browser.
 */
export async function savePhoto(tx: Tx, value: FormDataEntryValue | null, label: string): Promise<string | null> {
  if (!value || typeof value === "string" || value.size === 0) return null;
  if (value.size > MAX_BYTES) throw new ActionError(`${label} ২ মেগাবাইটের বেশি বড়। ছোট ছবি দিন।`);
  const data = Buffer.from(await value.arrayBuffer());
  const mimeType = sniff(data);
  if (!mimeType) throw new ActionError(`${label} শুধু JPG, PNG বা WebP ছবি হতে পারে।`);
  const [row] = await tx.insert(files).values({ mimeType, data }).returning({ id: files.id });
  return row.id;
}
