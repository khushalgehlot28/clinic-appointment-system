"use strict";
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { verifyPassword, issueToken, verifyToken, canBookFor, canViewAppointment, canCancel } = require("./auth");
const { validateRegistration, validateLogin, validateAppointment } = require("./validation");
const { publicUser } = require("./store");
const PUBLIC_DIR = path.join(__dirname, "..", "public");
const MIME = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript" };
function send(res, status, body) {
  const data = JSON.stringify(body);
  res.writeHead(status, { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(data) });
  res.end(data);
}
function readJson(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (c) => { raw += c; if (raw.length > 1e6) reject(new Error("body too large")); });
    req.on("end", () => { try { resolve(raw ? JSON.parse(raw) : {}); } catch { reject(new Error("invalid JSON")); } });
    req.on("error", reject);
  });
}
function actorFrom(req) {
  const header = req.headers.authorization || "";
  return header.startsWith("Bearer ") ? verifyToken(header.slice(7)) : null;
}
function createApp(store) {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://localhost");
    const route = `${req.method} ${url.pathname}`;
    try {
      if (route === "GET /api/health") return send(res, 200, { status: "ok" });
      if (route === "GET /api/doctors") return send(res, 200, { doctors: store.listDoctors() });
      if (route === "POST /api/auth/register") {
        const body = await readJson(req);
        const errors = validateRegistration(body);
        if (errors.length) return send(res, 400, { errors });
        try {
          const user = store.createUser(body);
          return send(res, 201, { user: publicUser(user), token: issueToken(user) });
        } catch (e) { if (e.code === "DUPLICATE") return send(res, 409, { error: e.message }); throw e; }
      }
      if (route === "POST /api/auth/login") {
        const body = await readJson(req);
        const errors = validateLogin(body);
        if (errors.length) return send(res, 400, { errors });
        const user = store.findUserByEmail(body.email);
        if (!user || !verifyPassword(body.password, user.passwordHash))
          return send(res, 401, { error: "invalid email or password" });
        return send(res, 200, { user: publicUser(user), token: issueToken(user) });
      }
      if (url.pathname.startsWith("/api/appointments")) {
        const actor = actorFrom(req);
        if (!actor) return send(res, 401, { error: "authentication required" });
        if (route === "GET /api/appointments") {
          const mine = store.listAppointments().filter((a) => canViewAppointment(actor, a));
          return send(res, 200, { appointments: mine });
        }
        if (route === "POST /api/appointments") {
          const body = await readJson(req);
          const errors = validateAppointment(body);
          if (errors.length) return send(res, 400, { errors });
          const patientId = body.patientId || actor.sub;
          if (!canBookFor(actor, patientId)) return send(res, 403, { error: "you can only book appointments for yourself" });
          const doctor = store.findUserById(body.doctorId);
          if (!doctor || doctor.role !== "doctor") return send(res, 404, { error: "doctor not found" });
          try {
            const appt = store.createAppointment({ patientId, doctorId: body.doctorId, date: body.date, time: body.time, reason: body.reason });
            return send(res, 201, { appointment: appt });
          } catch (e) { if (e.code === "CONFLICT") return send(res, 409, { error: e.message }); throw e; }
        }
        const cancel = url.pathname.match(/^\/api\/appointments\/([^/]+)\/cancel$/);
        if (req.method === "POST" && cancel) {
          const appt = store.listAppointments().find((a) => a.id === cancel[1]);
          if (!appt) return send(res, 404, { error: "appointment not found" });
          if (!canCancel(actor, appt)) return send(res, 403, { error: "not allowed to cancel this appointment" });
          if (appt.status === "cancelled") return send(res, 409, { error: "appointment already cancelled" });
          return send(res, 200, { appointment: store.cancelAppointment(appt.id) });
        }
      }
      if (req.method === "GET" && !url.pathname.startsWith("/api/")) {
        const file = url.pathname === "/" ? "index.html" : url.pathname.slice(1);
        const full = path.join(PUBLIC_DIR, file);
        if (full.startsWith(PUBLIC_DIR) && fs.existsSync(full) && MIME[path.extname(full)]) {
          res.writeHead(200, { "Content-Type": MIME[path.extname(full)] });
          return res.end(fs.readFileSync(full));
        }
      }
      return send(res, 404, { error: "not found" });
    } catch (e) {
      return send(res, e.message === "invalid JSON" ? 400 : 500, { error: e.message || "server error" });
    }
  });
}
module.exports = { createApp };
