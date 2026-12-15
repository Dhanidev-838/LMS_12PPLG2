import { NextRequest, NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { getSession, hashPassword } from "@/lib/auth";
import { requireRole, FULL_CRUD_ADMIN } from "@/lib/rbac";
import { isValidIdentityNumber } from "@/lib/identity-number";
import {
  importTemplateHeaders,
  normalizeImportText,
  parseBulkNames,
  parseImportWorkbook,
  type BulkImportKind,
  type BulkImportRow,
  type BulkImportState,
  type ParsedImportRow,
} from "@/lib/bulk-import";

export const runtime = "nodejs";

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_ROWS = 500;
const MAX_ACCOUNT_ROWS = 100;
const CREATE_CLASSROOMS_FOR_IMPORTED_ROMBEL = true;

interface PreparedRow extends ParsedImportRow {
  state: BulkImportState;
  message: string;
  summary: string;
}

class ImportInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ImportInputError";
  }
}

function isBulkImportKind(value: unknown): value is BulkImportKind {
  return value === "MAPEL" || value === "JURUSAN" || value === "ROMBEL" || value === "SISWA" || value === "GURU";
}

function normalizeEmail(value: string) {
  return normalizeImportText(value).toLocaleLowerCase("en-US");
}

function parseDate(value: string) {
  const normalized = normalizeImportText(value);
  if (!normalized) return null;

  const isoDate = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(normalized);
  const localDate = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(normalized);
  let year: number;
  let month: number;
  let day: number;
  if (isoDate) {
    year = Number(isoDate[1]);
    month = Number(isoDate[2]);
    day = Number(isoDate[3]);
  } else if (localDate) {
    day = Number(localDate[1]);
    month = Number(localDate[2]);
    year = Number(localDate[3]);
  } else {
    return null;
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return date;
}

function normalizeGender(value: string) {
  const normalized = normalizeImportText(value).toLocaleLowerCase("id-ID");
  if (!normalized) return "";
  if (["l", "laki", "laki laki", "laki-laki", "pria", "male"].includes(normalized)) return "Laki Laki";
  if (["p", "perempuan", "wanita", "female"].includes(normalized)) return "Perempuan";
  return null;
}

function buildRombelLabel(jenjang: string, tingkat: number, jurusanNama: string | null, rombel: string) {
  return jurusanNama
    ? [tingkat, jurusanNama, rombel].join(" ")
    : [jenjang, tingkat, rombel].join(" ");
}

function errorRow(row: ParsedImportRow, message: string, summary = Object.values(row.values).filter(Boolean).join(" · ")): PreparedRow {
  return { ...row, state: "ERROR", message, summary };
}

function readyRow(row: ParsedImportRow, values: Record<string, string>, summary: string): PreparedRow {
  return { ...row, values, state: "READY", message: "", summary };
}

function prepareRows(kind: BulkImportKind, rows: ParsedImportRow[]) {
  if (rows.length === 0) throw new Error("File tidak berisi baris data.");
  if (rows.length > MAX_ROWS) throw new Error(`Maksimal ${MAX_ROWS} baris data per impor.`);
  if ((kind === "SISWA" || kind === "GURU") && rows.length > MAX_ACCOUNT_ROWS) {
    throw new Error(`Impor akun dibatasi ${MAX_ACCOUNT_ROWS} baris per file agar proses tetap aman. Bagi file menjadi beberapa bagian.`);
  }

  const prepared: PreparedRow[] = rows.map((row) => {
    const values = Object.fromEntries(
      Object.entries(row.values).map(([field, value]) => [field, normalizeImportText(value)]),
    );

    if (kind === "MAPEL" || kind === "JURUSAN") {
      const nama = values.nama ?? "";
      if (nama.length < 2 || nama.length > 100) return errorRow(row, "Nama harus berisi 2–100 karakter.", nama || "(kosong)");
      return readyRow(row, { nama }, nama);
    }

    if (kind === "ROMBEL") {
      const jenjang = (values.jenjang ?? "").toUpperCase();
      const tingkat = Number(values.tingkat);
      const rombel = values.rombel ?? "";
      const jurusan = values.jurusan ?? "";
      if (!["SMP", "SMA", "SMK"].includes(jenjang)) return errorRow(row, "Jenjang harus SMP, SMA, atau SMK.");
      if (!Number.isInteger(tingkat) || tingkat < 1 || tingkat > 12) return errorRow(row, "Tingkat harus berupa angka 1–12.");
      if (!rombel || rombel.length > 40) return errorRow(row, "Rombel wajib diisi dan maksimal 40 karakter.");
      return readyRow(row, { jenjang, tingkat: String(tingkat), jurusan, rombel }, buildRombelLabel(jenjang, tingkat, jurusan || null, rombel));
    }

    const email = normalizeEmail(values.email ?? "");
    const nama = values.nama ?? "";
    const identityField = kind === "SISWA" ? "nis" : "nik";
    let identity = values[identityField] ?? "";
    if (kind === "SISWA" && /^\d{1,8}$/.test(identity)) identity = identity.padStart(9, "0");
    const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    if (!validEmail) return errorRow(row, "Email tidak valid.", email || "(email kosong)");
    if (!nama || nama.length > 150) return errorRow(row, "Nama wajib diisi dan maksimal 150 karakter.", nama || "(nama kosong)");
    if (!isValidIdentityNumber(kind, identity)) {
      return errorRow(row, kind === "SISWA" ? "NIS harus tepat 9 digit angka." : "NIK harus tepat 16 digit angka.", `${nama} · ${identity || "ID kosong"}`);
    }

    const rawTanggalLahir = values.tanggalLahir ?? "";
    const tanggalLahir = parseDate(rawTanggalLahir);
    if (rawTanggalLahir && !tanggalLahir) {
      return errorRow(row, "Tanggal lahir gunakan format YYYY-MM-DD atau DD/MM/YYYY.", `${nama} · ${email}`);
    }
    const gender = normalizeGender(values.jenisKelamin ?? "");
    if (gender === null) return errorRow(row, "Jenis kelamin harus Laki Laki atau Perempuan.", `${nama} · ${email}`);

    if (kind === "SISWA") {
      const kelasRombel = values.kelasRombel ?? "";
      if (!kelasRombel) return errorRow(row, "Kelas/Rombel wajib diisi untuk siswa.", `${nama} · ${email}`);
      return readyRow(
        row,
        { email, nama, nis: identity, kelasRombel, tanggalLahir: tanggalLahir?.toISOString() ?? "", jenisKelamin: gender },
        `${nama} · ${email} · NIS ${identity} · ${kelasRombel}`,
      );
    }

    return readyRow(
      row,
      { email, nama, nik: identity, tanggalLahir: tanggalLahir?.toISOString() ?? "", jenisKelamin: gender },
      `${nama} · ${email} · NIK ${identity}`,
    );
  });

  const seen = new Set<string>();
  for (const row of prepared) {
    if (row.state !== "READY") continue;
    const uniqueKey = kind === "MAPEL" || kind === "JURUSAN"
      ? `${kind}:${row.values.nama.toLocaleLowerCase("id-ID")}`
      : kind === "ROMBEL"
        ? `ROMBEL:${row.summary.toLocaleLowerCase("id-ID")}`
        : `${kind}:${row.values.email}:${row.values[kind === "SISWA" ? "nis" : "nik"]}`;
    if (seen.has(uniqueKey)) {
      row.state = "DUPLICATE";
      row.message = "Duplikat di dalam file; baris pertama yang dipertahankan.";
    } else {
      seen.add(uniqueKey);
    }
  }
  return prepared;
}

async function checkExistingRows(kind: BulkImportKind, rows: PreparedRow[]) {
  const eligible = rows.filter((row) => row.state === "READY");
  if (eligible.length === 0) return;

  if (kind === "MAPEL" || kind === "JURUSAN") {
    const existing = kind === "MAPEL"
      ? await db.mapel.findMany({ select: { nama: true } })
      : await db.jurusan.findMany({ select: { nama: true } });
    const names = new Set(existing.map((item) => item.nama.toLocaleLowerCase("id-ID")));
    for (const row of eligible) {
      const key = row.values.nama.toLocaleLowerCase("id-ID");
      if (names.has(key)) {
        row.state = "EXISTS";
        row.message = "Sudah terdaftar; akan dilewati.";
      } else {
        names.add(key);
      }
    }
    return;
  }

  if (kind === "ROMBEL") {
    const [jurusanList, referensiList] = await Promise.all([
      db.jurusan.findMany({ select: { id: true, nama: true } }),
      db.kelasReferensi.findMany({ select: { id: true, label: true } }),
    ]);
    const jurusanByName = new Map(jurusanList.map((item) => [item.nama.toLocaleLowerCase("id-ID"), item]));
    const referencesByLabel = new Set(referensiList.map((item) => item.label.toLocaleLowerCase("id-ID")));
    for (const row of eligible) {
      const rawJurusan = row.values.jurusan;
      const jurusan = rawJurusan ? jurusanByName.get(rawJurusan.toLocaleLowerCase("id-ID")) : null;
      if (rawJurusan && !jurusan) {
        row.state = "ERROR";
        row.message = `Jurusan "${rawJurusan}" belum terdaftar. Impor/tambahkan jurusan terlebih dahulu.`;
        continue;
      }
      row.values.jurusanId = jurusan?.id ?? "";
      row.values.jurusan = jurusan?.nama ?? "";
      const label = buildRombelLabel(row.values.jenjang, Number(row.values.tingkat), jurusan?.nama ?? null, row.values.rombel);
      row.values.label = label;
      row.summary = label;
      if (referencesByLabel.has(label.toLocaleLowerCase("id-ID"))) {
        row.state = "EXISTS";
        row.message = "Rombel sudah ada; tidak akan dibuat ulang.";
      } else {
        referencesByLabel.add(label.toLocaleLowerCase("id-ID"));
      }
    }
    return;
  }

  if (kind === "SISWA" || kind === "GURU") {
    const emailList = eligible.map((row) => row.values.email);
    const identityField = kind === "SISWA" ? "nis" : "nik";
    const identityList = eligible.map((row) => row.values[identityField]);
    const existingUsers = await db.user.findMany({
      where: {
        OR: [
          { email: { in: emailList } },
          kind === "SISWA" ? { nis: { in: identityList } } : { nik: { in: identityList } },
        ],
      },
      select: { email: true, nis: true, nik: true },
    });
    const emails = new Set(existingUsers.map((user) => user.email.toLocaleLowerCase("en-US")));
    const identities = new Set(existingUsers.map((user) => (kind === "SISWA" ? user.nis : user.nik)).filter((value): value is string => Boolean(value)));
    if (kind === "SISWA") {
      const references = await db.kelasReferensi.findMany({ select: { label: true } });
      const referenceLabels = new Set(references.map((item) => item.label.toLocaleLowerCase("id-ID")));
      for (const row of eligible) {
        if (emails.has(row.values.email) || identities.has(row.values.nis)) {
          row.state = "DUPLICATE";
          row.message = "Email atau NIS sudah dipakai akun lain; baris akan dilewati.";
        } else if (!referenceLabels.has(row.values.kelasRombel.toLocaleLowerCase("id-ID"))) {
          row.state = "ERROR";
          row.message = `Kelas/Rombel "${row.values.kelasRombel}" belum terdaftar.`;
        } else {
          emails.add(row.values.email);
          identities.add(row.values.nis);
        }
      }
    } else {
      for (const row of eligible) {
        if (emails.has(row.values.email) || identities.has(row.values.nik)) {
          row.state = "DUPLICATE";
          row.message = "Email atau NIK sudah dipakai akun lain; baris akan dilewati.";
        } else {
          emails.add(row.values.email);
          identities.add(row.values.nik);
        }
      }
    }
  }
}

function toPublicRow(row: PreparedRow): BulkImportRow {
  return {
    rowNumber: row.rowNumber,
    state: row.state,
    summary: row.summary,
    message: row.message || "Siap diimpor.",
    values: row.values,
  };
}

async function authorizeImport(kind: BulkImportKind) {
  const session = await getSession();
  requireRole(session, kind === "ROMBEL" || kind === "JURUSAN" ? ["SUPER_ADMIN"] : FULL_CRUD_ADMIN);
}

async function readImportRequest(request: NextRequest) {
  try {
    const contentType = request.headers.get("content-type") ?? "";
    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const kind = formData.get("kind");
      const action = formData.get("action");
      const file = formData.get("file");
      if (!isBulkImportKind(kind)) throw new ImportInputError("Jenis impor tidak valid.");
      if (!(file instanceof File)) throw new ImportInputError("Pilih file Excel terlebih dahulu.");
      if (file.size === 0 || file.size > MAX_FILE_BYTES) throw new ImportInputError("Ukuran file harus antara 1 byte dan 5 MB.");
      if (!file.name.toLocaleLowerCase("en-US").endsWith(".xlsx")) throw new ImportInputError("Gunakan file Excel .xlsx.");
      const rows = await parseImportWorkbook(await file.arrayBuffer(), kind);
      return { kind, action: action === "commit" ? "commit" : "preview", rows };
    }

    const body: unknown = await request.json();
    if (!body || typeof body !== "object") throw new ImportInputError("Data impor tidak valid.");
    const record = body as { kind?: unknown; action?: unknown; names?: unknown };
    if (!isBulkImportKind(record.kind)) throw new ImportInputError("Jenis impor tidak valid.");
    if (record.kind !== "MAPEL" && record.kind !== "JURUSAN") {
      throw new ImportInputError("Impor jenis data ini harus menggunakan file Excel.");
    }
    return {
      kind: record.kind,
      action: record.action === "commit" ? "commit" : "preview",
      rows: parseBulkNames(record.names),
    };
  } catch (error) {
    if (error instanceof ImportInputError) throw error;
    throw new ImportInputError(error instanceof Error ? error.message : "Data impor tidak valid.");
  }
}

function isUniqueConflict(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

async function importSimpleRow(kind: "MAPEL" | "JURUSAN", row: PreparedRow) {
  if (kind === "MAPEL") {
    await db.mapel.create({ data: { nama: row.values.nama } });
  } else {
    await db.jurusan.create({ data: { nama: row.values.nama } });
  }
}

async function importRombelRow(row: PreparedRow) {
  const label = row.values.label;
  const reference = await db.$transaction(async (tx) => {
    const existing = await tx.kelasReferensi.findUnique({ where: { label } });
    const rombel = existing ?? await tx.kelasReferensi.create({
      data: {
        label,
        jenjang: row.values.jenjang,
        tingkat: Number(row.values.tingkat),
        jurusanId: row.values.jurusanId || null,
        rombel: row.values.rombel,
      },
    });
    let classroomCreated = false;
    let studentsSynchronized = 0;
    if (CREATE_CLASSROOMS_FOR_IMPORTED_ROMBEL) {
      let classroom = await tx.kelas.findUnique({ where: { kelasReferensiId: rombel.id }, select: { id: true } });
      if (!classroom) {
        classroom = await tx.kelas.create({
          data: { judul: rombel.label, kelasReferensiId: rombel.id },
          select: { id: true },
        });
        classroomCreated = true;
      }
      const students = await tx.user.findMany({
        where: { role: "SISWA", kelasReferensiId: rombel.id },
        select: { id: true },
      });
      if (students.length > 0) {
        const result = await tx.kelasSiswa.createMany({
          data: students.map((student) => ({ kelasId: classroom!.id, siswaId: student.id })),
          skipDuplicates: true,
        });
        studentsSynchronized = result.count;
      }
    }
    return { created: !existing, classroomCreated, studentsSynchronized };
  });
  return reference;
}

async function importAccountRow(kind: "SISWA" | "GURU", row: PreparedRow) {
  const identity = row.values[kind === "SISWA" ? "nis" : "nik"];
  const password = await hashPassword(identity);
  await db.$transaction(async (tx) => {
    const kelasReferensiId = kind === "SISWA"
      ? (await tx.kelasReferensi.findFirst({
          where: { label: { equals: row.values.kelasRombel } },
          select: { id: true },
        }))?.id
      : null;
    if (kind === "SISWA" && !kelasReferensiId) {
      throw new Error(`Kelas/Rombel "${row.values.kelasRombel}" tidak lagi tersedia.`);
    }
    const user = await tx.user.create({
      data: {
        email: row.values.email,
        password,
        passwordSementara: true,
        role: kind,
        nama: row.values.nama,
        nis: kind === "SISWA" ? identity : null,
        nik: kind === "GURU" ? identity : null,
        tanggalLahir: row.values.tanggalLahir ? new Date(row.values.tanggalLahir) : null,
        jenisKelamin: row.values.jenisKelamin || null,
        kelasReferensiId,
      },
      select: { id: true, kelasReferensiId: true },
    });
    if (kind === "SISWA" && user.kelasReferensiId) {
      const classroom = await tx.kelas.findUnique({
        where: { kelasReferensiId: user.kelasReferensiId },
        select: { id: true },
      });
      if (classroom) {
        await tx.kelasSiswa.create({
          data: { kelasId: classroom.id, siswaId: user.id },
        });
      }
    }
  });
}

async function commitRows(kind: BulkImportKind, rows: PreparedRow[]) {
  const results: BulkImportRow[] = [];
  let created = 0;
  let skipped = 0;
  let failed = 0;

  for (const row of rows) {
    if (row.state !== "READY" && !(kind === "ROMBEL" && row.state === "EXISTS")) {
      results.push({ ...toPublicRow(row), state: row.state === "ERROR" ? "ERROR" : "SKIPPED" });
      if (row.state === "ERROR") failed += 1;
      else skipped += 1;
      continue;
    }

    try {
      if (kind === "MAPEL" || kind === "JURUSAN") {
        await importSimpleRow(kind, row);
        results.push({ ...toPublicRow(row), state: "IMPORTED", message: "Berhasil ditambahkan." });
        created += 1;
      } else if (kind === "ROMBEL") {
        const result = await importRombelRow(row);
        const changed = result.created || result.classroomCreated || result.studentsSynchronized > 0;
        results.push({
          ...toPublicRow(row),
          state: changed ? "IMPORTED" : "SKIPPED",
          message: [
            result.created ? "Rombel dibuat." : "Rombel sudah ada.",
            result.classroomCreated ? "Kelas pembelajaran dibuat." : "",
            result.studentsSynchronized ? `${result.studentsSynchronized} siswa disinkronkan.` : "",
          ].filter(Boolean).join(" "),
        });
        if (changed) created += 1;
        else skipped += 1;
      } else {
        await importAccountRow(kind, row);
        results.push({ ...toPublicRow(row), state: "IMPORTED", message: "Akun berhasil dibuat." });
        created += 1;
      }
    } catch (error) {
      if (isUniqueConflict(error)) {
        results.push({ ...toPublicRow(row), state: "SKIPPED", message: "Duplikat terdeteksi saat penyimpanan; baris dilewati." });
        skipped += 1;
      } else {
        console.error(`Bulk import ${kind}, row ${row.rowNumber} failed:`, error);
        results.push({ ...toPublicRow(row), state: "ERROR", message: "Gagal menyimpan baris ini. Periksa datanya lalu coba lagi." });
        failed += 1;
      }
    }
  }
  return { created, skipped, failed, rows: results };
}

function roleErrorResponse(error: unknown) {
  const name = error instanceof Error ? error.name : "";
  const status = name === "UnauthorizedError" ? 401 : name === "ForbiddenError" ? 403 : 500;
  return NextResponse.json({ error: error instanceof Error ? error.message : "Terjadi kesalahan." }, { status });
}

export async function GET(request: NextRequest) {
  try {
    const templateKind = request.nextUrl.searchParams.get("template");
    const exportKind = request.nextUrl.searchParams.get("export");
    const kind = isBulkImportKind(templateKind)
      ? templateKind
      : isBulkImportKind(exportKind)
        ? exportKind
        : null;
    if (!kind) return NextResponse.json({ error: "Jenis dokumen tidak valid." }, { status: 400 });
    await authorizeImport(kind);

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet("Impor");
    worksheet.addRow(importTemplateHeaders(kind));

    if (isBulkImportKind(exportKind)) {
      if (kind === "MAPEL") {
        const records = await db.mapel.findMany({ select: { nama: true }, orderBy: { nama: "asc" } });
        records.forEach((record) => worksheet.addRow([record.nama]));
      } else if (kind === "JURUSAN") {
        const records = await db.jurusan.findMany({ select: { nama: true }, orderBy: { nama: "asc" } });
        records.forEach((record) => worksheet.addRow([record.nama]));
      } else if (kind === "ROMBEL") {
        const records = await db.kelasReferensi.findMany({
          include: { jurusan: true },
          orderBy: [{ tingkat: "asc" }, { label: "asc" }],
        });
        records.forEach((record) => worksheet.addRow([
          record.jenjang,
          record.tingkat ?? "",
          record.jurusan?.nama ?? "",
          record.rombel ?? "",
        ]));
      } else {
        const records = await db.user.findMany({
          where: { role: kind },
          include: { kelasReferensi: true },
          orderBy: { nama: "asc" },
        });
        records.forEach((record) => worksheet.addRow(kind === "SISWA"
          ? [
              record.email,
              record.nis ?? "",
              record.nama,
              record.kelasReferensi?.label ?? "",
              record.tanggalLahir ? record.tanggalLahir.toISOString().slice(0, 10) : "",
              record.jenisKelamin ?? "",
            ]
          : [
              record.email,
              record.nik ?? "",
              record.nama,
              record.tanggalLahir ? record.tanggalLahir.toISOString().slice(0, 10) : "",
              record.jenisKelamin ?? "",
            ]));
      }
    }

    worksheet.getRow(1).font = { bold: true };
    worksheet.views = [{ state: "frozen", ySplit: 1 }];
    worksheet.columns = importTemplateHeaders(kind).map((header) => ({ header, width: Math.max(18, header.length + 4) }));
    if (kind === "SISWA" || kind === "GURU") {
      worksheet.getColumn(2).numFmt = "@";
    }
    const file = Buffer.from(await workbook.xlsx.writeBuffer());
    return new NextResponse(file, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="classify-${exportKind ? "export" : "template"}-${kind.toLocaleLowerCase("en-US")}.xlsx"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return roleErrorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = requireRole(await getSession(), FULL_CRUD_ADMIN);
    const { kind, action, rows: parsedRows } = await readImportRequest(request);
    requireRole(session, kind === "ROMBEL" || kind === "JURUSAN" ? ["SUPER_ADMIN"] : FULL_CRUD_ADMIN);
    let rows: PreparedRow[];
    try {
      rows = prepareRows(kind, parsedRows);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Data impor tidak valid.";
      return NextResponse.json({ error: message }, { status: 400 });
    }
    await checkExistingRows(kind, rows);

    if (action === "preview") {
      const preview = rows.map(toPublicRow);
      return NextResponse.json({
        data: preview,
        summary: {
          siap: rows.filter((row) => row.state === "READY").length,
          sudahAda: rows.filter((row) => row.state === "EXISTS" || row.state === "DUPLICATE").length,
          bermasalah: rows.filter((row) => row.state === "ERROR").length,
        },
      });
    }

    const result = await commitRows(kind, rows);
    return NextResponse.json({ data: result });
  } catch (error) {
    if (error instanceof Error && (error.name === "UnauthorizedError" || error.name === "ForbiddenError")) return roleErrorResponse(error);
    if (error instanceof ImportInputError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("Bulk import request failed:", error);
    return NextResponse.json({ error: "Gagal memproses impor. Coba lagi." }, { status: 500 });
  }
}
