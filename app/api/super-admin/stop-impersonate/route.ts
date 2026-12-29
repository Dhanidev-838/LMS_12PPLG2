import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { createSession, getSessionForImpersonationRestore } from "@/lib/auth";

export async function POST() {
  try {
    const session = await getSessionForImpersonationRestore();
    if (!session) {
      return NextResponse.json({ error: "Sesi Super Admin asli tidak lagi valid." }, { status: 401 });
    }
    const impersonatorId = session.impersonatorId;
    const impersonatorSessionVersion = session.impersonatorSessionVersion;
    if (!impersonatorId || impersonatorSessionVersion === undefined) {
      return NextResponse.json({ error: "Sesi impersonasi tidak valid." }, { status: 401 });
    }

    const impersonator = await db.user.findUnique({
      where: { id: impersonatorId },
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
    if (
      !impersonator
      || impersonator.role !== "SUPER_ADMIN"
      || impersonator.accountStatus !== "ACTIVE"
      || impersonator.sessionVersion !== impersonatorSessionVersion
    ) {
      return NextResponse.json({ error: "Sesi Super Admin asli tidak lagi valid." }, { status: 401 });
    }

    await createSession({
      userId: impersonator.id,
      email: impersonator.email,
      role: "SUPER_ADMIN",
      nama: impersonator.nama,
      passwordSementara: impersonator.passwordSementara,
      sessionVersion: impersonator.sessionVersion,
    });

    return NextResponse.json({
      message: "Kembali ke akun Super Admin.",
      redirectTo: "/super-admin?tab=AKUN",
    });
  } catch (error) {
    console.error("Gagal mengakhiri impersonasi:", error);
    return NextResponse.json({ error: "Terjadi kesalahan pada server." }, { status: 500 });
  }
}
