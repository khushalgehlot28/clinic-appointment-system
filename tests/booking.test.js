"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { Store } = require("../src/store");
const { validateRegistration, validateAppointment } = require("../src/validation");
test("seeded demo users exist and doctors are listed without hashes", () => {
  const store = new Store(null);
  assert.ok(store.findUserByEmail("admin@demo.clinic"));
  const doctors = store.listDoctors();
  assert.equal(doctors.length, 2);
  assert.ok(doctors.every((d) => !("passwordHash" in d)));
});
test("double-booking conflict detection; cancel frees the slot", () => {
  const store = new Store(null);
  const doctor = store.listDoctors()[0];
  const patient = store.findUserByEmail("patient@demo.clinic");
  const slot = { patientId: patient.id, doctorId: doctor.id, date: "2099-01-10", time: "10:00" };
  const appt = store.createAppointment(slot);
  assert.equal(store.hasConflict(doctor.id, slot.date, slot.time), true);
  assert.throws(() => store.createAppointment(slot), /already booked/);
  assert.doesNotThrow(() => store.createAppointment({ ...slot, time: "11:00" }));
  store.cancelAppointment(appt.id);
  assert.equal(store.hasConflict(doctor.id, slot.date, slot.time), false);
});
test("duplicate email registration is rejected", () => {
  const store = new Store(null);
  assert.throws(() => store.createUser({ name: "Copy", email: "patient@demo.clinic", password: "password123" }), /already registered/);
});
test("validation rules", () => {
  assert.ok(validateRegistration({ name: "A", email: "bad", password: "short" }).length >= 3);
  assert.ok(validateRegistration({ name: "Ok Name", email: "a@b.co", password: "password123", role: "admin" })
    .some((e) => e.includes("admin")));
  assert.deepEqual(validateRegistration({ name: "Ok Name", email: "a@b.co", password: "password123" }), []);
  assert.ok(validateAppointment({ doctorId: "d", date: "2000-01-01", time: "10:00" }, "2099-01-01").length);
  assert.ok(validateAppointment({ doctorId: "d", date: "2099-01-01", time: "25:99" }, "2099-01-01").length);
  assert.deepEqual(validateAppointment({ doctorId: "d", date: "2099-01-01", time: "10:00" }, "2099-01-01"), []);
});
