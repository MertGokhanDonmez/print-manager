import { parseGcodeFile } from "./gcode";
import { parseStl, type StlInfo } from "./stl";
import { parse3mf } from "./threemf";
import { ParseError, type ParsedSliceFile } from "./types";

export type UploadKind = "GCODE_3MF" | "GCODE" | "STL";

export function detectKind(fileName: string): UploadKind | null {
  const n = fileName.toLowerCase();
  if (n.endsWith(".3mf")) return "GCODE_3MF";
  if (n.endsWith(".gcode") || n.endsWith(".gco") || n.endsWith(".g")) return "GCODE";
  if (n.endsWith(".stl")) return "STL";
  return null;
}

export type ParsedUpload = { kind: "STL"; stl: StlInfo } | { kind: "GCODE_3MF" | "GCODE"; slice: ParsedSliceFile };

export function parseUpload(fileName: string, data: Uint8Array): ParsedUpload {
  const kind = detectKind(fileName);
  if (kind === "GCODE_3MF") return { kind, slice: parse3mf(data) };
  if (kind === "GCODE") return { kind, slice: parseGcodeFile(new TextDecoder().decode(data)) };
  if (kind === "STL") return { kind, stl: parseStl(data) };
  throw new ParseError("Desteklenmeyen dosya türü. .gcode.3mf, .gcode veya .stl yükleyin.");
}

export { ParseError };
