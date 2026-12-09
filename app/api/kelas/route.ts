import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { requireRole, requireAuth, FULL_CRUD_ADMIN } from "@/lib/rbac";

// GET /api/kelas -> daftar kelas, SCOPED per role:
// - ADMIN_TIER: semua kelas (buat listing admin & dropdown "Kirim ke Kelas" gak relevan buat role ini)
// - GURU: cuma kelas yang dia ajar (KelasGuruMapel) -- penting biar dropdown "Kirim ke Kelas" di
//   ModalTugas/ModalBuatAsesmen/ModalMateri gak nampilin kelas orang lain
// - SISWA: cuma kelas yang dia ikuti (KelasSiswa)
export async function GET() {
  const session = requireAuth(await getSession());

  if (session.role === "GURU") {
    const kelas = await db.kelas.findMany({
      where: { guruMapel: { some: { guruId: session.userId } } },
      include: {
        kelasReferensi: { include: { jurusan: true } },
        _count: { select: { siswa: true } },
      },
      orderBy: { createdAt: "asc" },
    });
    return NextResponse.json({ data: kelas });
  }

  if (session.role === "SISWA") {
    const kelas = await db.kelas.findMany({
      where: { siswa: { some: { siswaId: session.userId } } },
      include: {
        kelasReferensi: { include: { jurusan: true } },
        _count: { select: { siswa: true } },
      },
      orderBy: { createdAt: "asc" },
    });
    return NextResponse.json({ data: kelas });
  }

  // ADMIN_TIER
  const kelas = await db.kelas.findMany({
    include: {
      kelasReferensi: { include: { jurusan: true } },
      _count: { select: { siswa: true } },
    },
    orderBy: { createdAt: "asc" },
  });
  return NextResponse.json({ data: kelas });
}

// POST /api/kelas -> create one rombel classroom or all missing classrooms
export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    requireRole(session, FULL_CRUD_ADMIN);

    const body: unknown = await req.json();
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Pilihan pembuatan kelas tidak valid." }, { status: 400 });
    }
    const { mode, kelasReferensiId } = body as { mode?: unknown; kelasReferensiId?: unknown };
    if (mode !== "ALL_MISSING" && mode !== "SINGLE") {
      return NextResponse.json({ error: "Pilih buat semua rombel atau satu kelas rombel." }, { status: 400 });
    }
    if (mode === "SINGLE" && (typeof kelasReferensiId !== "string" || !kelasReferensiId)) {
      return NextResponse.json({ error: "Pilih kelas rombel terlebih dahulu." }, { status: 400 });
    }

    const result = await db.$transaction(async (tx) => {
      const referensiList = await tx.kelasReferensi.findMany({
        where: mode === "SINGLE" ? { id: kelasReferensiId as string } : {},
        orderBy: [{ tingkat: "asc" }, { label: "asc" }],
      });
      if (mode === "SINGLE" && referensiList.length === 0) {
        return { missingReference: true as const };
      }

      const referensiIds = referensiList.map((referensi) => referensi.id);
      if (referensiIds.length === 0) {
        return { missingReference: false as const, created: 0, synchronized: 0, total: 0 };
      }

      const existing = await tx.kelas.findMany({
        where: { kelasReferensiId: { in: referensiIds } },
        select: { kelasReferensiId: true },
      });
      const existingIds = new Set(existing.map((kelas) => kelas.kelasReferensiId).filter((id): id is string => id !== null));
      const newReferences = referensiList.filter((referensi) => !existingIds.has(referensi.id));
      const created = newReferences.length
        ? await tx.kelas.createMany({
            data: newReferences.map((referensi) => ({
              judul: referensi.label,
              kelasReferensiId: referensi.id,
            })),
            skipDuplicates: true,
          })
        : { count: 0 };

      const kelasList = await tx.kelas.findMany({
        where: { kelasReferensiId: { in: referensiIds } },
        select: { id: true, kelasReferensiId: true },
      });
      const siswaList = await tx.user.findMany({
        where: { role: "SISWA", kelasReferensiId: { in: referensiIds } },
        select: { id: true, kelasReferensiId: true },
      });
      const siswaByRombel = new Map<string, string[]>();
      for (const siswa of siswaList) {
        if (!siswa.kelasReferensiId) continue;
        const siswaIds = siswaByRombel.get(siswa.kelasReferensiId) ?? [];
        siswaIds.push(siswa.id);
        siswaByRombel.set(siswa.kelasReferensiId, siswaIds);
      }
      const memberships = kelasList.flatMap((kelas) =>
        kelas.kelasReferensiId
          ? (siswaByRombel.get(kelas.kelasReferensiId) ?? []).map((siswaId) => ({ kelasId: kelas.id, siswaId }))
          : []
      );
      const synchronized = memberships.length
        ? await tx.kelasSiswa.createMany({ data: memberships, skipDuplicates: true })
        : { count: 0 };

      return {
        missingReference: false as const,
        created: created.count,
        synchronized: synchronized.count,
        total: referensiList.length,
      };
    });

    if (result.missingReference) {
      return NextResponse.json({ error: "Kelas rombel tidak ditemukan." }, { status: 404 });
    }
    if (result.total === 0) {
      return NextResponse.json({ error: "Belum ada kelas rombel terdaftar." }, { status: 409 });
    }
    return NextResponse.json({
      message: `${result.created} kelas baru dibuat; rombel yang sudah ada tidak digandakan.`,
      data: { dibuat: result.created, siswaDisinkronkan: result.synchronized, jumlahRombel: result.total },
    }, { status: result.created > 0 ? 201 : 200 });
  } catch (err: unknown) {
    if (err instanceof Error && "code" in err && err.code === "P2002") {
      return NextResponse.json({ error: "Kelas untuk rombel tersebut sudah dibuat." }, { status: 409 });
    }
    const name = err instanceof Error ? err.name : "";
    const message = err instanceof Error ? err.message : "Terjadi kesalahan.";
    const status = name === "UnauthorizedError" ? 401 : name === "ForbiddenError" ? 403 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}