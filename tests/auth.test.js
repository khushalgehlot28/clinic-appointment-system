"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { hashPassword, verifyPassword, issueToken, verifyToken, canBookFor, canViewAppointment } = require("../src/auth");
test("password hashing verifies correct and rejects wrong", () => {
  const stored = hashPassword("correct horse battery");
  assert.match(stored, /^scrypt:/);
  assert.equal(verifyPassword("correct horse battery", stored), true);
  assert.equal(verifyPassword("wrong password", stored), false);
  assert.notEqual(hashPassword("correct horse battery"), stored); // random salt
});
test("token issue/verify roundtrip, tamper and expiry rejected", () => {
  const token = issueToken({ id: "u1", role: "patient", email: "p@demo.clinic" });
  const payload = verifyToken(token);
  assert.equal(payload.sub, "u1"); assert.equal(payload.role, "patient");
  assert.equal(verifyToken(token.slice(0, -2) + "xx"), null);
  assert.equal(verifyToken("not-a-token"), null);
  assert.equal(verifyToken(token, Date.now() + 1000 * 60 * 60 * 9), null);
});
test("role authorization logic", () => {
  const patient = { sub: "p1", role: "patient" }, doctor = { sub: "d1", role: "doctor" }, admin = { sub: "a1", role: "admin" };
  const appt = { patientId: "p1", doctorId: "d1" };
  assert.equal(canBookFor(patient, "p1"), true);
  assert.equal(canBookFor(patient, "p2"), false);
  assert.equal(canBookFor(doctor, "p1"), false);
  assert.equal(canBookFor(admin, "p2"), true);
  assert.equal(canViewAppointment(patient, appt), true);
  assert.equal(canViewAppointment(doctor, appt), true);
  assert.equal(canViewAppointment({ sub: "p9", role: "patient" }, appt), false);
  assert.equal(canViewAppointment(admin, appt), true);
});
