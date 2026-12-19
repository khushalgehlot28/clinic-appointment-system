"use strict";
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { Store } = require("../src/store");
const { createApp } = require("../src/app");
let server, base;
before(async () => { server = createApp(new Store(null)); await new Promise((r) => server.listen(0, r)); base = `http://127.0.0.1:${server.address().port}`; });
after(() => server.close());
async function call(path, options = {}) {
  const res = await fetch(base + path, { ...options, headers: { "Content-Type": "application/json", ...(options.headers || {}) } });
  return { status: res.status, body: await res.json().catch(() => ({})) };
}
test("full flow: login, book, conflict 409, list, cancel, auth errors", async () => {
  assert.equal((await call("/api/health")).status, 200);
  const bad = await call("/api/auth/login", { method: "POST", body: JSON.stringify({ email: "patient@demo.clinic", password: "wrong-password" }) });
  assert.equal(bad.status, 401);
  const login = await call("/api/auth/login", { method: "POST", body: JSON.stringify({ email: "patient@demo.clinic", password: "patient12345" }) });
  assert.equal(login.status, 200); assert.ok(login.body.token);
  const auth = { Authorization: "Bearer " + login.body.token };
  const doctors = (await call("/api/doctors")).body.doctors;
  const date = new Date(Date.now() + 864e5 * 7).toISOString().slice(0, 10);
  const payload = JSON.stringify({ doctorId: doctors[0].id, date, time: "09:30", reason: "Checkup" });
  assert.equal((await call("/api/appointments", { method: "POST", body: payload })).status, 401); // no token
  const booked = await call("/api/appointments", { method: "POST", headers: auth, body: payload });
  assert.equal(booked.status, 201);
  assert.equal((await call("/api/appointments", { method: "POST", headers: auth, body: payload })).status, 409); // double-book
  const list = await call("/api/appointments", { headers: auth });
  assert.equal(list.body.appointments.length, 1);
  const id = booked.body.appointment.id;
  assert.equal((await call(`/api/appointments/${id}/cancel`, { method: "POST", headers: auth })).status, 200);
  assert.equal((await call(`/api/appointments/${id}/cancel`, { method: "POST", headers: auth })).status, 409);
  assert.equal((await call("/api/appointments", { method: "POST", headers: auth,
    body: JSON.stringify({ doctorId: "missing", date, time: "12:00" }) })).status, 404);
  assert.equal((await call("/api/appointments", { method: "POST", headers: auth,
    body: JSON.stringify({ doctorId: doctors[0].id, date: "2000-01-01", time: "12:00" }) })).status, 400);
});
test("register validation and duplicate handling", async () => {
  assert.equal((await call("/api/auth/register", { method: "POST",
    body: JSON.stringify({ name: "X", email: "bad", password: "short" }) })).status, 400);
  const ok = await call("/api/auth/register", { method: "POST",
    body: JSON.stringify({ name: "New Patient", email: "new@demo.clinic", password: "password123" }) });
  assert.equal(ok.status, 201); assert.equal(ok.body.user.role, "patient");
  assert.equal((await call("/api/auth/register", { method: "POST",
    body: JSON.stringify({ name: "New Patient", email: "new@demo.clinic", password: "password123" }) })).status, 409);
});
