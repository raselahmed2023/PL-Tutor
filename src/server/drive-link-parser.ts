import { inflateSync } from "node:zlib";

export type DriveDocumentKind = "document" | "spreadsheet" | "presentation" | "file";

export interface DriveDocumentInfo {
  id: string;
  kind: DriveDocumentKind;
  hostname: string;
  exportUrl: string;
  downloadUrl: string;
}

export interface DriveDocumentContent extends DriveDocumentInfo {
  text: string;
}

export class DriveReaderError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = "DriveReaderError";
    this.code = code;
  }
}

const MAX_DOCUMENT_BYTES = 15 * 1024 * 1024;
const MAX_EXTRACTED_CHARS = 150_000;
/** After this time a PDF isn't read any further. The text found until then is kept. */
const MAX_READING_MS = 10_000;
const ALLOWED_FETCH_HOSTS = new Set([
  "drive.google.com",
  "docs.google.com",
  "drive.usercontent.google.com",
]);

function isAllowedFetchUrl(url: URL) {
  return url.protocol === "https:" && !url.port && !url.username && !url.password &&
    (ALLOWED_FETCH_HOSTS.has(url.hostname) || url.hostname.endsWith(".googleusercontent.com"));
}

export function parseDriveDocumentLink(input: string): DriveDocumentInfo | null {
  const url = URL.parse(input.trim());
  if (!url || url.protocol !== "https:" || url.port || url.username || url.password) return null;
  if (url.hostname !== "drive.google.com" && url.hostname !== "docs.google.com") return null;

  const idPattern = "([A-Za-z0-9_-]+)";

  const docMatch = url.pathname.match(new RegExp(`^/(document)/d/${idPattern}(?:/|$)`));
  if (docMatch) {
    const id = docMatch[2];
    const exportUrl = `https://docs.google.com/document/d/${id}/export?format=txt`;
    return { id, kind: "document", hostname: url.hostname, exportUrl, downloadUrl: exportUrl };
  }

  const sheetMatch = url.pathname.match(new RegExp(`^/(spreadsheets)/d/${idPattern}(?:/|$)`));
  if (sheetMatch) {
    const id = sheetMatch[2];
    const exportUrl = `https://docs.google.com/spreadsheets/d/${id}/export?format=csv`;
    return { id, kind: "spreadsheet", hostname: url.hostname, exportUrl, downloadUrl: exportUrl };
  }

  const slideMatch = url.pathname.match(new RegExp(`^/(presentation)/d/${idPattern}(?:/|$)`));
  if (slideMatch) {
    const id = slideMatch[2];
    const exportUrl = `https://docs.google.com/presentation/d/${id}/export/txt`;
    return { id, kind: "presentation", hostname: url.hostname, exportUrl, downloadUrl: exportUrl };
  }

  const fileMatch = url.pathname.match(new RegExp(`^/(?:file/d|uc)/${idPattern}(?:/|$)`));
  if (fileMatch) {
    const id = fileMatch[1];
    const downloadUrl = `https://drive.google.com/uc?export=download&id=${id}`;
    return { id, kind: "file", hostname: url.hostname, exportUrl: downloadUrl, downloadUrl };
  }

  if (url.pathname === "/open" || url.pathname === "/uc") {
    const id = url.searchParams.get("id");
    if (id && /^[A-Za-z0-9_-]+$/.test(id)) {
      const downloadUrl = `https://drive.google.com/uc?export=download&id=${id}`;
      return { id, kind: "file", hostname: url.hostname, exportUrl: downloadUrl, downloadUrl };
    }
  }

  return null;
}

export function driveDocumentId(input: string) {
  return parseDriveDocumentLink(input)?.id ?? null;
}

function decodePdfLiteral(literal: string) {
  let result = "";
  for (let index = 0; index < literal.length; index += 1) {
    const char = literal[index];
    if (char !== "\\") {
      result += char;
      continue;
    }
    index += 1;
    const next = literal[index];
    if (next === undefined) break;
    if (next === "n") result += "\n";
    else if (next === "r") result += "\r";
    else if (next === "t") result += "\t";
    else if (next === "b") result += "\b";
    else if (next === "f") result += "\f";
    else if (next === "(" || next === ")" || next === "\\") result += next;
    else if (next === "\r") {
      if (literal[index + 1] === "\n") index += 1;
    } else if (next === "\n") {
      // line continuation
    } else if (/[0-7]/.test(next)) {
      let octal = next;
      while (octal.length < 3 && /[0-7]/.test(literal[index + 1] ?? "")) {
        octal += literal[index + 1];
        index += 1;
      }
      result += String.fromCharCode(parseInt(octal, 8));
    } else {
      result += next;
    }
  }
  return result;
}

function decodePdfHex(hex: string) {
  const cleaned = hex.replace(/\s+/g, "");
  if (!cleaned) return "";
  let bytes = "";
  for (let index = 0; index < cleaned.length; index += 2) {
    const pair = cleaned.slice(index, index + 2).padEnd(2, "0");
    const code = Number.parseInt(pair, 16);
    if (!Number.isNaN(code)) bytes += String.fromCharCode(code);
  }
  if (bytes.charCodeAt(0) === 0xfe && bytes.charCodeAt(1) === 0xff) {
    let decoded = "";
    for (let index = 2; index + 1 < bytes.length; index += 2) {
      decoded += String.fromCharCode((bytes.charCodeAt(index) << 8) | bytes.charCodeAt(index + 1));
    }
    return decoded;
  }
  return bytes;
}

function extractTextOperators(content: string) {
  const parts: string[] = [];

  const literalPattern = /\(((?:\\.|[^\\()])*)\)\s*(?:Tj|'|")/g;
  let match: RegExpExecArray | null;
  while ((match = literalPattern.exec(content))) {
    parts.push(decodePdfLiteral(match[1]));
  }

  const hexPattern = /<([0-9A-Fa-f\s]+)>\s*Tj/g;
  while ((match = hexPattern.exec(content))) {
    parts.push(decodePdfHex(match[1]));
  }

  // Each alternative starts with another character. If they overlapped, a list without TJ would take forever.
  const arrayPattern = /\[((?:\((?:\\.|[^\\()])*\)|<[0-9A-Fa-f\s]+>|[^\[\]()<>])*)\]\s*TJ/g;
  while ((match = arrayPattern.exec(content))) {
    const inner = match[1];
    const tokenPattern = /\(((?:\\.|[^\\()])*)\)|<([0-9A-Fa-f\s]+)>/g;
    let token: RegExpExecArray | null;
    let segment = "";
    while ((token = tokenPattern.exec(inner))) {
      segment += token[1] !== undefined ? decodePdfLiteral(token[1]) : decodePdfHex(token[2]);
    }
    if (segment) parts.push(segment);
  }

  return parts.join(" ").replace(/[^\S\n]+/g, " ").replace(/ ?\n[ \n]*/g, "\n").trim();
}

export function extractPdfText(bytes: Uint8Array) {
  const raw = Buffer.from(bytes).toString("latin1");
  const deadline = Date.now() + MAX_READING_MS;
  const chunks: string[] = [];
  let found = 0;
  const streamStart = /stream\r?\n/g;
  const streamEnd = "\nendstream";
  let match: RegExpExecArray | null;

  while (found <= MAX_EXTRACTED_CHARS && Date.now() < deadline && (match = streamStart.exec(raw))) {
    const start = streamStart.lastIndex;
    const end = raw.indexOf(streamEnd, start);
    if (end < 0) break;
    streamStart.lastIndex = end + streamEnd.length;
    const body = raw.slice(start, raw[end - 1] === "\r" ? end - 1 : end);
    const header = raw.slice(Math.max(0, match.index - 400), match.index);
    let content = body;
    if (header.includes("/FlateDecode")) {
      try {
        content = inflateSync(Buffer.from(body, "latin1"), { maxOutputLength: MAX_DOCUMENT_BYTES }).toString("latin1");
      } catch {
        continue;
      }
    }
    if (!content.includes("Tj") && !content.includes("TJ")) continue;
    const extracted = extractTextOperators(content);
    if (extracted) chunks.push(extracted);
    found += extracted.length;
  }

  let text = chunks.join("\n").trim();
  if (!text && (raw.includes("Tj") || raw.includes("TJ"))) {
    text = extractTextOperators(raw);
  }
  return text.slice(0, MAX_EXTRACTED_CHARS);
}

export function stripHtmlToText(html: string) {
  const withoutBlocks = html.split(/<(?=(?:script|style)\b)/i)
    .map((part, index) => index ? part.replace(/^[\s\S]*?(?:<\/(?:script|style)>|$)/i, " ") : part).join("")
    .replace(/<\/(p|div|li|tr|h[1-6]|br)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^<>]+>/g, " ");
  const decoded = withoutBlocks
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_match, code) => String.fromCharCode(Number(code)));
  return decoded.replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n").trim();
}

function looksLikePdf(bytes: Uint8Array) {
  return bytes.length >= 5
    && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 && bytes[4] === 0x2d;
}

async function requestDriveBytes(url: string, redirects = 0, signal = AbortSignal.timeout(20_000)): Promise<{
  bytes: Uint8Array; contentType: string; finalUrl: string;
}> {
  const target = URL.parse(url);
  if (!target || !isAllowedFetchUrl(target) || redirects > 5) {
    throw new DriveReaderError("DRIVE_REDIRECT_BLOCKED", "The document redirected outside Google Drive.");
  }
  const response = await fetch(target, {
    redirect: "manual",
    headers: {
      Accept: "text/plain, text/csv, application/pdf, text/html;q=0.8, */*;q=0.5",
      "User-Agent": "PL-Academy-Curriculum-Reader/1.0",
    },
    signal,
  });

  if ([301, 302, 303, 307, 308].includes(response.status)) {
    await response.body?.cancel();
    const location = response.headers.get("location");
    const next = location && URL.parse(location, target);
    if (!next) throw new DriveReaderError("DRIVE_REDIRECT_BLOCKED", "The document link is unavailable.");
    return requestDriveBytes(next.href, redirects + 1, signal);
  }
  if (!response.ok) {
    throw new DriveReaderError("DRIVE_FETCH_FAILED", `Google Drive returned HTTP ${response.status}.`);
  }

  const declaredLength = Number(response.headers.get("content-length") ?? "0");
  if (Number.isFinite(declaredLength) && declaredLength > MAX_DOCUMENT_BYTES) {
    await response.body?.cancel();
    throw new DriveReaderError("DRIVE_DOCUMENT_TOO_LARGE", "The source document exceeds the 15 MB limit.");
  }

  const reader = response.body?.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (reader) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_DOCUMENT_BYTES) {
      await reader.cancel();
      throw new DriveReaderError("DRIVE_DOCUMENT_TOO_LARGE", "The source document exceeds the 15 MB limit.");
    }
    chunks.push(value);
  }
  return {
    bytes: Buffer.concat(chunks, size),
    contentType: (response.headers.get("content-type") ?? "").toLowerCase(),
    finalUrl: response.url || url,
  };
}

function documentTextFromResponse(
  bytes: Uint8Array,
  contentType: string,
) {
  if (looksLikePdf(bytes) || contentType.includes("application/pdf")) {
    return extractPdfText(bytes);
  }
  const decoded = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
  if (contentType.includes("text/html") || /^\s*<!doctype html|^\s*<html/i.test(decoded)) {
    return stripHtmlToText(decoded);
  }
  return decoded.trim();
}

/**
 * Reads a public view-only Google Drive/Docs document ephemerally in memory.
 * No binary data, uploads, or extracted text are ever written to disk or the database.
 */
export async function readDriveDocument(sourceUrl: string): Promise<DriveDocumentContent> {
  const info = parseDriveDocumentLink(sourceUrl);
  if (!info) {
    throw new DriveReaderError(
      "INVALID_DRIVE_LINK",
      "Provide a public Google Drive file or Google Docs link.",
    );
  }

  let { bytes, contentType } = await requestDriveBytes(info.exportUrl);
  let text = documentTextFromResponse(bytes, contentType);

  if (!text && info.kind === "file") {
    const alternateUrl = `https://drive.usercontent.google.com/download?id=${info.id}&export=download&confirm=t`;
    const alternate = await requestDriveBytes(alternateUrl);
    bytes = alternate.bytes;
    contentType = alternate.contentType;
    text = documentTextFromResponse(bytes, contentType);
  }

  if (!text) {
    throw new DriveReaderError(
      "DRIVE_DOCUMENT_EMPTY",
      "No readable text could be extracted. Check that the link is public and view-only.",
    );
  }

  return { ...info, text: text.slice(0, MAX_EXTRACTED_CHARS) };
}

export async function fetchDriveDocumentText(sourceUrl: string) {
  const document = await readDriveDocument(sourceUrl);
  return document.text;
}
