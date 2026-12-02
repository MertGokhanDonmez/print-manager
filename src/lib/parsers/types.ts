import { UserError } from "@/lib/errors";

export interface ParsedFilament {
  /** 1 tabanlı filament/AMS slotu */
  slot: number;
  material: string;
  colorHex: string | null;
  usedG: number;
  usedM: number | null;
}

export interface ParsedPlate {
  index: number;
  printTimeSec: number;
  weightG: number;
  objectCount: number | null;
  filaments: ParsedFilament[];
  thumbnailPng: Uint8Array | null;
}

export interface ParsedSliceFile {
  kind: "GCODE_3MF" | "GCODE";
  slicer: string | null;
  printerModel: string | null;
  nozzleMm: number | null;
  plates: ParsedPlate[];
  warnings: string[];
}

export class ParseError extends UserError {
  constructor(message: string) {
    super(message);
    this.name = "ParseError";
  }
}
