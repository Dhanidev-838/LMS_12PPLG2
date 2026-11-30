import { randomBytes } from "node:crypto";

export function generateAccessToken() {
  return randomBytes(9).toString("base64url").toUpperCase();
}
