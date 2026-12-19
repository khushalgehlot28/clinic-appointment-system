"use strict";
const crypto = require("node:crypto");
// Demo secret fallback so the project runs out of the box; set AUTH_SECRET in real deployments.
const SECRET = process.env.AUTH_SECRET || "demo-only-secret-change-me";
const TOKEN_TTL_MS = 1000 * 60 * 60 * 8;
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${hash}`;
}
function verifyPassword(password, stored) {
  if (typeof stored !== "string") return false;
  const [scheme, salt, hash] = stored.split(":");
  if (scheme !== "scrypt" || !salt || !hash) return false;
  const candidate = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, "hex");
  return candidate.length === expected.length && crypto.timingSafeEqual(candidate, expected);
}
const b64url = (buf) => Buffer.from(buf).toString("base64url");
function issueToken(user, now = Date.now()) {
  const payload = b64url(JSON.stringify({ sub: user.id, role: user.role, email: user.email, exp: now + TOKEN_TTL_MS }));
  const sig = crypto.createHmac("sha256", SECRET).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}
function verifyToken(token, now = Date.now()) {
  if (typeof token !== "string" || !token.includes(".")) return null;
  const [payload, sig] = token.split(".");
  const expected = crypto.createHmac("sha256", SECRET).update(payload).digest("base64url");
  const a = Buffer.from(sig || ""), b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return data.exp > now ? data : null;
  } catch { return null; }
}
const ROLES = ["admin", "doctor", "patient"];
function canBookFor(actor, patientId) { return actor.role === "admin" || (actor.role === "patient" && actor.sub === patientId); }
function canViewAppointment(actor, appt) {
  return actor.role === "admin" || appt.patientId === actor.sub || appt.doctorId === actor.sub;
}
function canCancel(actor, appt) { return canViewAppointment(actor, appt); }
module.exports = { hashPassword, verifyPassword, issueToken, verifyToken, ROLES, canBookFor, canViewAppointment, canCancel };
