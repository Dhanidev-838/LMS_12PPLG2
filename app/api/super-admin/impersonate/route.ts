import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { createSession, getSession } from "@/lib/auth";
import { ForbiddenError, getDashboardPath, requireRole, UnauthorizedError } from "@/lib/rbac";

export async function POST(request: NextRequest) {
  try {
    const session = requireRole(await getSession(), ["SUPER_ADMIN"]);
    if (session.impersonatorId) {
      return NextResponse.json({ error: "Sesi impersonasi sudah aktif." }, { status: 409 });
    }

    const body: unknown = await request.json();
    const targetId =
      typeof body === "object" && body !== null && "targetId" in body
        ? body.targetId
        : null;
    if (typeof targetId !== "string" || !targetId.trim()) {
      return NextResponse.json({ error: "Akun tujuan tidak valid." }, { status: 400 });
    }

    const target = await db.user.findUnique({
      where: { id: targetId },
      select: {
        id: true,
        role: true,
        nama: true,
        email: true,
        passwordSementara: true,
        sessionVersion: true,
        accountStatus: true,
      },
    });
    if (!target || (target.role !== "GURU" && target.role !== "SISWA")) {
      return NextResponse.json({ error: "Login As hanya tersedia untuk akun Guru atau Siswa." }, { status: 404 });
    }
    if (target.accountStatus !== "ACTIVE") {
      return NextResponse.json({ error: "Akun ini nonaktif dan tidak dapat digunakan." }, { status: 403 });
    }

    await createSession({
      userId: target.id,
      email: target.email,
      role: target.role,
      nama: target.nama,
      passwordSementara: target.passwordSementara,
      sessionVersion: target.sessionVersion,
      impersonatorId: session.userId,
      impersonatorSessionVersion: session.sessionVersion,
    });

    return NextResponse.json({
      message: "Berhasil masuk sebagai user.",
      redirectTo: getDashboardPath(target.role),
    });
  } catch (error) {
    const status =
      error instanceof UnauthorizedError ? 401 :
      error instanceof ForbiddenError ? 403 : 500;
    if (status === 500) console.error("Gagal memulai impersonasi:", error);
    const message = error instanceof Error ? error.message : "Terjadi kesalahan pada server.";
    return NextResponse.json(
      { error: status === 500 ? "Terjadi kesalahan pada server." : message },
      { status },
    );
  }
}
