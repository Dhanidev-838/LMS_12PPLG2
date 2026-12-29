import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { db } from "@/lib/db";

// ============================
// KONFIGURASI
// ============================
const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET ?? "ganti-ini-di-env-jangan-dipake-production"
);
const COOKIE_NAME = "classify_session";
const TOKEN_EXPIRY = "7d"; // token/login berlaku 7 hari

export type SessionPayload = {
  userId: string;
  passwordSementara: boolean;
  sessionVersion: number;
  email: string;
  role: "ADMIN" | "SUPER_ADMIN" | "KEPSEK" | "KURIKULUM" | "GURU" | "SISWA";
  nama: string;
  impersonatorId?: string;
  impersonatorSessionVersion?: number;
};

// ============================
// PASSWORD HASHING
// ============================
export async function hashPassword(plainPassword: string): Promise<string> {
  return bcrypt.hash(plainPassword, 10);
}

export async function comparePassword(
  plainPassword: string,
  hashedPassword: string
): Promise<boolean> {
  return bcrypt.compare(plainPassword, hashedPassword);
}

// ============================
// JWT SIGN & VERIFY
// ============================
export async function signToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(TOKEN_EXPIRY)
    .sign(JWT_SECRET);
}

export async function verifyToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET);
    return payload as unknown as SessionPayload;
  } catch (err) {
    // token invalid, expired, atau tampered
    return null;
  }
}

// ============================
// COOKIE SESSION HELPER
// (dipake di API routes / server components, BUKAN di middleware.ts)
// ============================
export async function createSession(payload: SessionPayload) {
  const token = await signToken(payload);
  const cookieStore = await cookies();

  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7, // 7 hari (detik)
  });
}

export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;

  if (!token) return null;
  const payload = await verifyToken(token);
  if (!payload) return null;

  const user = await db.user.findUnique({
    where: { id: payload.userId },
    select: { accountStatus: true, sessionVersion: true },
  });
  if (
    !user
    || user.accountStatus !== "ACTIVE"
    || payload.sessionVersion !== user.sessionVersion
  ) {
    return null;
  }

  const hasImpersonatorId = typeof payload.impersonatorId === "string";
  const hasImpersonatorVersion = typeof payload.impersonatorSessionVersion === "number";
  if (hasImpersonatorId !== hasImpersonatorVersion) return null;
  if (hasImpersonatorId) {
    if (payload.role !== "GURU" && payload.role !== "SISWA") return null;
    const impersonator = await db.user.findUnique({
      where: { id: payload.impersonatorId },
      select: { role: true, accountStatus: true, sessionVersion: true },
    });
    if (
      !impersonator
      || impersonator.role !== "SUPER_ADMIN"
      || impersonator.accountStatus !== "ACTIVE"
      || impersonator.sessionVersion !== payload.impersonatorSessionVersion
    ) {
      return null;
    }
  }

  return { ...payload, sessionVersion: user.sessionVersion };
}

export async function getSessionForImpersonationRestore(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;

  const payload = await verifyToken(token);
  if (
    !payload
    || typeof payload.impersonatorId !== "string"
    || typeof payload.impersonatorSessionVersion !== "number"
    || (payload.role !== "GURU" && payload.role !== "SISWA")
  ) {
    return null;
  }

  // Keep the escape path available even if the target account was disabled or deleted.
  const impersonator = await db.user.findUnique({
    where: { id: payload.impersonatorId },
    select: {
      role: true,
      accountStatus: true,
      sessionVersion: true,
    },
  });
  if (
    !impersonator
    || impersonator.role !== "SUPER_ADMIN"
    || impersonator.accountStatus !== "ACTIVE"
    || impersonator.sessionVersion !== payload.impersonatorSessionVersion
  ) {
    return null;
  }

  return payload;
}

export async function destroySession() {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}

export { COOKIE_NAME };