import ExcelJS from "exceljs";

export type BulkImportKind = "MAPEL" | "JURUSAN" | "ROMBEL" | "SISWA" | "GURU";
export type BulkImportState = "READY" | "EXISTS" | "DUPLICATE" | "ERROR" | "IMPORTED" | "SKIPPED";

export interface BulkImportRow {
  rowNumber: number;
  state: BulkImportState;
  summary: string;
  message: string;
  values: Record<string, string>;
}

export interface ParsedImportRow {
  rowNumber: number;
  values: Record<string, string>;
}

const REQUIRED_FIELDS: Record<BulkImportKind, string[]> = {
  MAPEL: ["nama"],
  JURUSAN: ["nama"],
  ROMBEL: ["jenjang", "tingkat", "rombel"],
  SISWA: ["email", "nis", "nama", "kelasRombel"],
  GURU: ["email", "nik", "nama"],
};

const FIELD_ALIASES: Record<BulkImportKind, Record<string, string[]>> = {
  MAPEL: {
    nama: ["nama", "namamapel", "mapel", "matapelajaran", "subject"],
  },
  JURUSAN: {
    nama: ["nama", "namajurusan", "jurusan", "programkeahlian", "department"],
  },
  ROMBEL: {
    jenjang: ["jenjang", "tingkatpendidikan", "level"],
    tingkat: ["tingkat", "tingkatkelas", "kelas", "grade"],
    jurusan: ["jurusan", "programkeahlian", "department"],
    rombel: ["rombel", "namarombel", "kelompok", "group"],
  },
  SISWA: {
    email: ["email", "emailsiswa", "alamatemail"],
    nis: ["nis", "nomorinduksiswa", "nomorinduk"],
    nama: ["nama", "namasiswa", "namalengkap", "name"],
    kelasRombel: ["kelasrombel", "kelas", "rombel", "kelasreferensi"],
    tanggalLahir: ["tanggallahir", "lahir", "birthdate", "dateofbirth"],
    jenisKelamin: ["jeniskelamin", "gender", "sex"],
  },
  GURU: {
    email: ["email", "emailguru", "alamatemail"],
    nik: ["nik", "nomorindukkependudukan", "nomorinduk"],
    nama: ["nama", "namaguru", "namalengkap", "name"],
    tanggalLahir: ["tanggallahir", "lahir", "birthdate", "dateofbirth"],
    jenisKelamin: ["jeniskelamin", "gender", "sex"],
  },
};

export function normalizeImportText(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

function normalizeHeader(value: string) {
  return value
    .toLocaleLowerCase("id-ID")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "");
}

function cellToText(value: unknown, displayText: string) {
  if (value instanceof Date && Number.isFinite(value.getTime())) {
    return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
  }
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return normalizeImportText(String(value));
  }
  return normalizeImportText(displayText);
}

function findHeaderRow(worksheet: ExcelJS.Worksheet, kind: BulkImportKind) {
  const aliases = FIELD_ALIASES[kind];
  const required = REQUIRED_FIELDS[kind];
  const maxHeaderRows = Math.min(worksheet.rowCount, 10);

  for (let rowNumber = 1; rowNumber <= maxHeaderRows; rowNumber += 1) {
    const row = worksheet.getRow(rowNumber);
    const headers = new Map<string, number>();
    for (let columnNumber = 1; columnNumber <= Math.min(row.cellCount, 30); columnNumber += 1) {
      const header = normalizeHeader(cellToText(row.getCell(columnNumber).value, row.getCell(columnNumber).text));
      if (header) headers.set(header, columnNumber);
    }

    const columns: Record<string, number> = {};
    for (const [field, fieldAliases] of Object.entries(aliases)) {
      const column = fieldAliases.map(normalizeHeader).map((alias) => headers.get(alias)).find((value) => value !== undefined);
      if (column !== undefined) columns[field] = column;
    }
    if (required.every((field) => columns[field] !== undefined)) return { rowNumber, columns };
  }
  return null;
}

export async function parseImportWorkbook(buffer: ArrayBuffer, kind: BulkImportKind): Promise<ParsedImportRow[]> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const worksheet = workbook.worksheets[0];
  if (!worksheet) throw new Error("File Excel tidak memiliki sheet yang bisa dibaca.");
  if (worksheet.rowCount > 501 || worksheet.columnCount > 30) {
    throw new Error("File maksimal berisi 500 baris data dan 30 kolom.");
  }

  const header = findHeaderRow(worksheet, kind);
  if (!header) {
    const required = REQUIRED_FIELDS[kind].join(", ");
    throw new Error(`Kolom wajib tidak terdeteksi. Gunakan template Excel; kolom yang diperlukan: ${required}.`);
  }

  const rows: ParsedImportRow[] = [];
  for (let rowNumber = header.rowNumber + 1; rowNumber <= worksheet.rowCount; rowNumber += 1) {
    const row = worksheet.getRow(rowNumber);
    const values: Record<string, string> = {};
    for (const [field, columnNumber] of Object.entries(header.columns)) {
      const cell = row.getCell(columnNumber);
      values[field] = cellToText(cell.value, cell.text);
    }
    if (Object.values(values).every((value) => !value)) continue;
    rows.push({ rowNumber, values });
  }
  return rows;
}

export function parseBulkNames(names: unknown): ParsedImportRow[] {
  if (!Array.isArray(names)) throw new Error("Daftar nama tidak valid.");
  if (names.length > 500) throw new Error("Maksimal 500 baris per impor.");
  return names
    .map((value, index) => ({
      rowNumber: index + 1,
      values: { nama: typeof value === "string" ? normalizeImportText(value) : "" },
    }))
    .filter((row) => row.values.nama.length > 0);
}

export function accountTemplateHeaders(kind: "SISWA" | "GURU") {
  return kind === "SISWA"
    ? ["Email", "NIS", "Nama", "Kelas/Rombel", "Tanggal Lahir", "Jenis Kelamin"]
    : ["Email", "NIK", "Nama", "Tanggal Lahir", "Jenis Kelamin"];
}

export function importTemplateHeaders(kind: BulkImportKind) {
  switch (kind) {
    case "MAPEL":
      return ["Nama Mapel"];
    case "JURUSAN":
      return ["Nama Jurusan"];
    case "ROMBEL":
      return ["Jenjang", "Tingkat", "Jurusan", "Rombel"];
    case "SISWA":
    case "GURU":
      return accountTemplateHeaders(kind);
  }
}
