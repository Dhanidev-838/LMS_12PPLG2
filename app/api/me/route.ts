import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession, getSessionForImpersonationRestore } from "@/lib/auth";

// GET /api/me -> info user yang lagi login (buat header dashboard)
// query fresh ke DB (bukan cuma dari JWT) biar nama/foto yang baru diedit langsung kepakai,
// gak perlu nunggu user login ulang.
export async function GET() {
  const session = await getSession();
  if (!session) {
    const restoreSession = await getSessionForImpersonationRestore();
    if (!restoreSession) {
      return NextResponse.json({ error: "Belum login." }, { status: 401 });
    }

    const target = await db.user.findUnique({
      where: { id: restoreSession.userId },
      select: { id: true, nama: true, role: true, fotoProfil: true },
    });
    return NextResponse.json({
      data: target ?? {
        id: restoreSession.userId,
        nama: "Akun tidak tersedia",
        role: restoreSession.role,
        fotoProfil: null,
      },
      isImpersonating: true,
      accessRevoked: true,
    });
  }

  const user = await db.user.findUnique({
    where: { id: session.userId },
    select: { id: true, nama: true, email: true, role: true, fotoProfil: true },
  });

  if (!user) {
    return NextResponse.json({ error: "Akun tidak ditemukan." }, { status: 404 });
  }

  return NextResponse.json({
    data: user,
    isImpersonating: Boolean(session.impersonatorId),
  });
}