"use strict";
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { hashPassword } = require("./auth");
const SAMPLE_PATH = path.join(__dirname, "..", "data", "sample.json");
const DEFAULT_DB = path.join(__dirname, "..", "data", "db.json");
function seedData() {
  const sample = JSON.parse(fs.readFileSync(SAMPLE_PATH, "utf8"));
  return {
    users: sample.users.map((u) => ({ id: crypto.randomUUID(), name: u.name, email: u.email.toLowerCase(),
      role: u.role, specialty: u.specialty || null, passwordHash: hashPassword(u.password) })),
    appointments: [],
  };
}
/** JSON-file store. Pass dbPath=null for an in-memory store (used by tests). */
class Store {
  constructor(dbPath = DEFAULT_DB) {
    this.dbPath = dbPath;
    if (dbPath && fs.existsSync(dbPath)) this.data = JSON.parse(fs.readFileSync(dbPath, "utf8"));
    else { this.data = seedData(); this.save(); }
  }
  save() {
    if (!this.dbPath) return;
    fs.mkdirSync(path.dirname(this.dbPath), { recursive: true });
    const tmp = this.dbPath + ".tmp";
    fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2));
    fs.renameSync(tmp, this.dbPath); // atomic replace
  }
  findUserByEmail(email) { return this.data.users.find((u) => u.email === String(email).toLowerCase()) || null; }
  findUserById(id) { return this.data.users.find((u) => u.id === id) || null; }
  createUser({ name, email, password, role = "patient", specialty = null }) {
    if (this.findUserByEmail(email)) { const e = new Error("email already registered"); e.code = "DUPLICATE"; throw e; }
    const user = { id: crypto.randomUUID(), name: String(name).trim(), email: String(email).toLowerCase(),
      role, specialty, passwordHash: hashPassword(password) };
    this.data.users.push(user); this.save(); return user;
  }
  listDoctors() { return this.data.users.filter((u) => u.role === "doctor").map(publicUser); }
  hasConflict(doctorId, date, time) {
    return this.data.appointments.some((a) => a.doctorId === doctorId && a.date === date && a.time === time && a.status === "booked");
  }
  createAppointment({ patientId, doctorId, date, time, reason = "" }) {
    if (this.hasConflict(doctorId, date, time)) { const e = new Error("doctor already booked at that date/time"); e.code = "CONFLICT"; throw e; }
    const appt = { id: crypto.randomUUID(), patientId, doctorId, date, time, reason: String(reason || ""), status: "booked", createdAt: new Date().toISOString() };
    this.data.appointments.push(appt); this.save(); return appt;
  }
  cancelAppointment(id) {
    const appt = this.data.appointments.find((a) => a.id === id);
    if (!appt) return null;
    appt.status = "cancelled"; this.save(); return appt;
  }
  listAppointments() { return [...this.data.appointments].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)); }
}
function publicUser(u) { return { id: u.id, name: u.name, email: u.email, role: u.role, specialty: u.specialty || null }; }
module.exports = { Store, publicUser, seedData, DEFAULT_DB };
