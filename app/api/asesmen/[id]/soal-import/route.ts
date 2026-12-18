import { NextRequest, NextResponse } from "next/server";
import ExcelJS from "exceljs";
import mammoth from "mammoth";
import { PDFParse } from "pdf-parse";
import PDFDocument from "pdfkit";
import {
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  TextRun,
} from "docx";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { requireRole } from "@/lib/rbac";

type Params = { params: Promise<{ id: string }> };
type QuestionType = "PILIHAN_GANDA" | "CHECKBOX" | "ESSAY";

interface ImportedQuestion {
  rowNumber: number;
  tipe: QuestionType;
  pertanyaan: string;
  opsi: { teks: string; isBenar: boolean }[];
  state: "READY" | "ERROR";
  message: string;
}

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_QUESTIONS = 500;

async function authorizeQuestionImport(asesmenId: string, allowCompleted = false, allowSuperAdmin = true) {
  const session = await getSession();
  const validSession = requireRole(session, allowSuperAdmin ? ["GURU", "SUPER_ADMIN"] : ["GURU"]);
  const asesmen = await db.asesmen.findUnique({
    where: { id: asesmenId },
    select: { id: true, judul: true, guruId: true, status: true },
  });
  if (!asesmen) throw new Error("Asesmen tidak ditemukan.");
  if (!allowCompleted && asesmen.status !== "PROSES") throw new Error("Soal hanya dapat diimpor saat asesmen masih berstatus Proses.");
  if (validSession.role !== "SUPER_ADMIN" && asesmen.guruId !== validSession.userId) {
    throw new Error("Bukan asesmen milik anda.");
  }
  return asesmen;
}

function roleError(error: unknown) {
  const name = error instanceof Error ? error.name : "";
  const status = name === "UnauthorizedError" ? 401 : name === "ForbiddenError" ? 403 : name === "NotFoundError" ? 404 : 500;
  return NextResponse.json({ error: error instanceof Error ? error.message : "Terjadi kesalahan." }, { status });
}

function normalizeType(value: string): QuestionType | null {
  const normalized = value.trim().toUpperCase().replace(/[^A-Z]/g, "_");
  if (["PILIHANGANDA", "PILIHAN_GANDA", "MULTIPLECHOICE", "PG"].includes(normalized)) return "PILIHAN_GANDA";
  if (["CHECKBOX", "MULTIPLEANSWER", "MULTIPLEANSWERS", "JAWABANLEBIHDARI SATU", "JAWABAN_LEBIH_DARI_SATU"].includes(normalized)) return "CHECKBOX";
  if (["ESSAY", "ESAI", "URAIAN"].includes(normalized)) return "ESSAY";
  return null;
}

function resolveKey(keyText: string, options: string[], type: QuestionType) {
  if (type === "ESSAY") return [];
  const parts = keyText
    .split(/[,;|]+/)
    .map((part) => part.trim())
    .filter(Boolean);
  const indexes = new Set<number>();
  for (const part of parts) {
    const letter = /^([A-Z])(?:[.)]\s*)?$/i.exec(part);
    if (letter) {
      const index = letter[1].toUpperCase().charCodeAt(0) - 65;
      if (index >= 0 && index < options.length) indexes.add(index);
      continue;
    }
    const exactIndex = options.findIndex((option) => option.trim().toLocaleLowerCase("id-ID") === part.toLocaleLowerCase("id-ID"));
    if (exactIndex >= 0) indexes.add(exactIndex);
  }
  return options.map((_, index) => indexes.has(index));
}

function validateQuestion(question: ImportedQuestion) {
  if (!question.pertanyaan.trim()) {
    question.state = "ERROR";
    question.message = "Pertanyaan wajib diisi.";
  } else if (question.tipe !== "ESSAY" && question.opsi.length < 2) {
    question.state = "ERROR";
    question.message = "Minimal 2 opsi jawaban.";
  } else if (question.tipe !== "ESSAY" && question.tipe === "PILIHAN_GANDA" && question.opsi.filter((option) => option.isBenar).length !== 1) {
    question.state = "ERROR";
    question.message = "Pilihan Ganda harus memiliki tepat 1 kunci jawaban.";
  } else if (question.tipe !== "ESSAY" && !question.opsi.some((option) => option.isBenar)) {
    question.state = "ERROR";
    question.message = "Jawaban benar belum ditentukan.";
  } else {
    question.state = "READY";
    question.message = "Siap diimpor.";
  }
  return question;
}

async function parseExcel(buffer: ArrayBuffer): Promise<ImportedQuestion[]> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const worksheet = workbook.worksheets[0];
  if (!worksheet) throw new Error("File Excel tidak memiliki sheet.");
  if (worksheet.rowCount > MAX_QUESTIONS + 1 || worksheet.columnCount > 30) {
    throw new Error(`Maksimal ${MAX_QUESTIONS} soal dan 30 kolom.`);
  }

  const headerRow = worksheet.getRow(1);
  const headers = new Map<string, number>();
  for (let column = 1; column <= worksheet.columnCount; column += 1) {
    const text = String(headerRow.getCell(column).text ?? "").trim().toLocaleLowerCase("id-ID").replace(/[^a-z]/g, "");
    if (text) headers.set(text, column);
  }
  const typeColumn = headers.get("tipe") ?? headers.get("tipesoal");
  const questionColumn = headers.get("pertanyaan") ?? headers.get("soal");
  if (!questionColumn) throw new Error("Kolom Pertanyaan/Soal tidak ditemukan pada baris header.");

  const optionColumns = [1, 2, 3, 4, 5, 6]
    .map((index) => headers.get(`opsi${index}`))
    .filter((column): column is number => Boolean(column));
  const genericOptionColumns = Array.from(headers.entries())
    .filter(([header]) => /^opsi[A-F]$/.test(header) || /^option[A-F]$/.test(header))
    .map(([, column]) => column);
  const keyColumn = headers.get("kuncijawaban") ?? headers.get("jawaban") ?? headers.get("kunci");

  const questions: ImportedQuestion[] = [];
  for (let rowNumber = 2; rowNumber <= worksheet.rowCount; rowNumber += 1) {
    const row = worksheet.getRow(rowNumber);
    const pertanyaan = String(row.getCell(questionColumn).text ?? "").trim();
    if (!pertanyaan) continue;
    const rawType = typeColumn ? String(row.getCell(typeColumn).text ?? "").trim() : "";
    const tipe = normalizeType(rawType) ?? (optionColumns.length || genericOptionColumns.length ? "PILIHAN_GANDA" : "ESSAY");
    const usedColumns = optionColumns.length ? optionColumns : genericOptionColumns;
    const opsiText = usedColumns
      .map((column) => String(row.getCell(column).text ?? "").trim())
      .filter(Boolean);
    const keyText = keyColumn ? String(row.getCell(keyColumn).text ?? "").trim() : "";
    const correct = resolveKey(keyText, opsiText, tipe);
    questions.push(validateQuestion({
      rowNumber,
      tipe,
      pertanyaan,
      opsi: tipe === "ESSAY" ? [] : opsiText.map((teks, index) => ({ teks, isBenar: correct[index] ?? false })),
      state: "READY",
      message: "",
    }));
  }
  if (questions.length === 0) throw new Error("Tidak ada soal pada file Excel.");
  return questions;
}

function parseTextQuestions(text: string): ImportedQuestion[] {
  const lines = text
    .replace(/\r/g, "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  const starts = lines
    .map((line, index) => ({ line, index, match: /^(\d+)[.)]\s*(.+)$/.exec(line) }))
    .filter((item) => item.match);

  const questions: ImportedQuestion[] = [];
  if (starts.length === 0) throw new Error("Format dokumen tidak dikenali. Gunakan daftar bernomor, contoh: 1. Pertanyaan.");

  starts.forEach((start, blockIndex) => {
    const end = blockIndex + 1 < starts.length ? starts[blockIndex + 1].index : lines.length;
    const block = lines.slice(start.index, end);
    const pertanyaan = start.match![2];
    let tipe: QuestionType = "PILIHAN_GANDA";
    const options: { teks: string; isBenar: boolean }[] = [];
    let keyText = "";
    for (const line of block.slice(1)) {
      const typeMatch = /^tipe\s*[:=-]\s*(.+)$/i.exec(line);
      if (typeMatch) {
        tipe = normalizeType(typeMatch[1]) ?? tipe;
        continue;
      }
      const keyMatch = /^(?:kunci(?:\s+jawaban)?|jawaban|answer)\s*[:=-]\s*(.+)$/i.exec(line);
      if (keyMatch) {
        keyText = keyMatch[1];
        continue;
      }
      const optionMatch = /^([A-F])[.)]\s*(.+)$/i.exec(line);
      if (optionMatch) options.push({ teks: optionMatch[2], isBenar: false });
    }
    if (options.length === 0) tipe = "ESSAY";
    const optionTexts = options.map((option) => option.teks);
    const correct = resolveKey(keyText, optionTexts, tipe);
    questions.push(validateQuestion({
      rowNumber: start.index + 1,
      tipe,
      pertanyaan,
      opsi: options.map((option, index) => ({ ...option, isBenar: correct[index] ?? false })),
      state: "READY",
      message: "",
    }));
  });
  if (questions.length > MAX_QUESTIONS) throw new Error(`Maksimal ${MAX_QUESTIONS} soal per impor.`);
  return questions;
}

async function parseDocument(file: File): Promise<ImportedQuestion[]> {
  const buffer = Buffer.from(await file.arrayBuffer());
  const name = file.name.toLocaleLowerCase("en-US");
  let text = "";
  if (name.endsWith(".docx")) {
    const result = await mammoth.extractRawText({ buffer });
    text = result.value;
  } else if (name.endsWith(".pdf")) {
    const parser = new PDFParse({ data: buffer });
    try {
      const result = await parser.getText();
      text = result.text;
    } finally {
      await parser.destroy();
    }
  } else {
    throw new Error("Gunakan file Excel .xlsx, Word .docx, atau PDF .pdf.");
  }
  return parseTextQuestions(text);
}

async function loadQuestions(asesmenId: string) {
  return db.soal.findMany({
    where: { asesmenId },
    include: { opsi: { orderBy: { urutan: "asc" } } },
    orderBy: { urutan: "asc" },
  });
}

export async function GET(request: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    await authorizeQuestionImport(id, true);
    const format = request.nextUrl.searchParams.get("format") ?? "excel";
    const questions = await loadQuestions(id);
    const asesmen = await db.asesmen.findUnique({ where: { id }, select: { judul: true } });
    const safeTitle = (asesmen?.judul ?? "asesmen").replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLocaleLowerCase("en-US");

    if (format === "excel-template") {
      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet("Soal");
      worksheet.columns = [
        { header: "Tipe", key: "tipe", width: 18 },
        { header: "Pertanyaan", key: "pertanyaan", width: 60 },
        { header: "Opsi A", key: "a", width: 28 },
        { header: "Opsi B", key: "b", width: 28 },
        { header: "Opsi C", key: "c", width: 28 },
        { header: "Opsi D", key: "d", width: 28 },
        { header: "Opsi E", key: "e", width: 28 },
        { header: "Opsi F", key: "f", width: 28 },
        { header: "Kunci Jawaban", key: "kunci", width: 20 },
      ];
      worksheet.getRow(1).font = { bold: true };
      worksheet.views = [{ state: "frozen", ySplit: 1 }];
      worksheet.addRow({
        tipe: "PILIHAN_GANDA",
        pertanyaan: "Contoh pertanyaan?",
        a: "Opsi A",
        b: "Opsi B",
        c: "Opsi C",
        d: "Opsi D",
        kunci: "A",
      });
      worksheet.addRow({
        tipe: "CHECKBOX",
        pertanyaan: "Contoh soal jawaban lebih dari satu?",
        a: "Opsi A",
        b: "Opsi B",
        c: "Opsi C",
        d: "Opsi D",
        kunci: "A,C",
      });
      worksheet.addRow({
        tipe: "ESSAY",
        pertanyaan: "Contoh soal uraian?",
        kunci: "",
      });
      const file = Buffer.from(await workbook.xlsx.writeBuffer());
      return new NextResponse(new Uint8Array(file), {
        headers: {
          "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename="${safeTitle}-template-soal.xlsx"`,
        },
      });
    }

    if (format === "excel") {
      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet("Soal");
      worksheet.columns = [
        { header: "Tipe", key: "tipe", width: 18 },
        { header: "Pertanyaan", key: "pertanyaan", width: 60 },
        { header: "Opsi A", key: "a", width: 28 },
        { header: "Opsi B", key: "b", width: 28 },
        { header: "Opsi C", key: "c", width: 28 },
        { header: "Opsi D", key: "d", width: 28 },
        { header: "Opsi E", key: "e", width: 28 },
        { header: "Opsi F", key: "f", width: 28 },
        { header: "Kunci Jawaban", key: "kunci", width: 20 },
      ];
      worksheet.getRow(1).font = { bold: true };
      worksheet.views = [{ state: "frozen", ySplit: 1 }];
      questions.forEach((question) => {
        const optionTexts = question.opsi.map((option) => option.teks);
        const key = question.opsi
          .map((option, index) => option.isBenar ? String.fromCharCode(65 + index) : "")
          .filter(Boolean)
          .join(",");
        worksheet.addRow({
          tipe: question.tipe,
          pertanyaan: question.pertanyaan,
          a: optionTexts[0] ?? "",
          b: optionTexts[1] ?? "",
          c: optionTexts[2] ?? "",
          d: optionTexts[3] ?? "",
          e: optionTexts[4] ?? "",
          f: optionTexts[5] ?? "",
          kunci: key,
        });
      });
      const file = Buffer.from(await workbook.xlsx.writeBuffer());
      return new NextResponse(new Uint8Array(file), {
        headers: {
          "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename="${safeTitle}-soal.xlsx"`,
        },
      });
    }

    if (format === "docx") {
      const paragraphs: Paragraph[] = [
        new Paragraph({ text: asesmen?.judul ?? "Asesmen", heading: HeadingLevel.TITLE }),
      ];
      questions.forEach((question, index) => {
        paragraphs.push(new Paragraph({
          children: [new TextRun({ text: `${index + 1}. ${question.pertanyaan}`, bold: true })],
        }));
        question.opsi.forEach((option, optionIndex) => {
          paragraphs.push(new Paragraph({
            text: `${String.fromCharCode(65 + optionIndex)}. ${option.teks}${option.isBenar ? " [Jawaban benar]" : ""}`,
          }));
        });
        if (question.opsi.length === 0) paragraphs.push(new Paragraph({ text: "Jawaban: Essay" }));
      });
      const document = new Document({ sections: [{ children: paragraphs }] });
      const file = await Packer.toBuffer(document);
      return new NextResponse(new Uint8Array(file), {
        headers: {
          "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          "Content-Disposition": `attachment; filename="${safeTitle}-soal.docx"`,
        },
      });
    }

    if (format === "pdf") {
      const chunks: Buffer[] = [];
      await new Promise<void>((resolve, reject) => {
        const document = new PDFDocument({ margin: 50 });
        document.on("data", (chunk: Buffer) => chunks.push(chunk));
        document.on("end", resolve);
        document.on("error", reject);
        document.fontSize(18).text(asesmen?.judul ?? "Asesmen", { align: "center" });
        document.moveDown();
        questions.forEach((question, index) => {
          document.fontSize(12).text(`${index + 1}. ${question.pertanyaan}`, { continued: false });
          question.opsi.forEach((option, optionIndex) => {
            document.fontSize(11).text(`   ${String.fromCharCode(65 + optionIndex)}. ${option.teks}${option.isBenar ? " [Jawaban benar]" : ""}`);
          });
          if (question.opsi.length === 0) document.fontSize(11).text("   Jawaban: Essay");
          document.moveDown(0.5);
        });
        document.end();
      });
      const file = Buffer.concat(chunks);
      return new NextResponse(new Uint8Array(file), {
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="${safeTitle}-soal.pdf"`,
        },
      });
    }

    return NextResponse.json({ error: "Format ekspor tidak valid." }, { status: 400 });
  } catch (error) {
    return roleError(error);
  }
}

export async function POST(request: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    await authorizeQuestionImport(id, false, false);
    const formData = await request.formData();
    const action = formData.get("action");
    const file = formData.get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "Pilih file Excel, DOCX, atau PDF." }, { status: 400 });
    if (file.size === 0 || file.size > MAX_FILE_BYTES) {
      return NextResponse.json({ error: "Ukuran file harus antara 1 byte dan 5 MB." }, { status: 400 });
    }

    const name = file.name.toLocaleLowerCase("en-US");
    let questions: ImportedQuestion[];
    if (name.endsWith(".xlsx")) {
      questions = await parseExcel(await file.arrayBuffer());
    } else if (name.endsWith(".docx") || name.endsWith(".pdf")) {
      questions = await parseDocument(file);
    } else {
      return NextResponse.json({ error: "Gunakan file Excel .xlsx, Word .docx, atau PDF .pdf." }, { status: 400 });
    }

    if (questions.length > MAX_QUESTIONS) {
      return NextResponse.json({ error: `Maksimal ${MAX_QUESTIONS} soal per impor.` }, { status: 400 });
    }

    if (action !== "commit") {
      return NextResponse.json({
        data: questions,
        summary: {
          siap: questions.filter((question) => question.state === "READY").length,
          bermasalah: questions.filter((question) => question.state === "ERROR").length,
        },
      });
    }

    const ready = questions.filter((question) => question.state === "READY");
    if (ready.length === 0) return NextResponse.json({ error: "Tidak ada soal valid untuk disimpan." }, { status: 400 });

    const result = await db.$transaction(async (tx) => {
      const count = await tx.soal.count({ where: { asesmenId: id } });
      let created = 0;
      for (let index = 0; index < ready.length; index += 1) {
        const question = ready[index];
        await tx.soal.create({
          data: {
            asesmenId: id,
            urutan: count + index + 1,
            tipe: question.tipe,
            pertanyaan: question.pertanyaan,
            opsi: question.tipe === "ESSAY"
              ? undefined
              : {
                  create: question.opsi.map((option, optionIndex) => ({
                    teks: option.teks,
                    isBenar: option.isBenar,
                    urutan: optionIndex + 1,
                  })),
                },
          },
        });
        created += 1;
      }
      return created;
    });

    return NextResponse.json({
      data: {
        created: result,
        failed: questions.length - ready.length,
        rows: questions,
      },
    });
  } catch (error) {
    if (error instanceof Error) return roleError(error);
    return NextResponse.json({ error: "Gagal memproses dokumen soal." }, { status: 500 });
  }
}
