"use strict";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
function validateRegistration(body = {}) {
  const errors = [];
  if (!body.name || String(body.name).trim().length < 2) errors.push("name must be at least 2 characters");
  if (!EMAIL_RE.test(body.email || "")) errors.push("a valid email is required");
  if (!body.password || String(body.password).length < 8) errors.push("password must be at least 8 characters");
  if (body.role && !["patient", "doctor"].includes(body.role))
    errors.push("role must be 'patient' or 'doctor' (admin accounts are seeded only)");
  return errors;
}
function validateLogin(body = {}) {
  const errors = [];
  if (!EMAIL_RE.test(body.email || "")) errors.push("a valid email is required");
  if (!body.password) errors.push("password is required");
  return errors;
}
function validateAppointment(body = {}, today = new Date().toISOString().slice(0, 10)) {
  const errors = [];
  if (!body.doctorId) errors.push("doctorId is required");
  if (!DATE_RE.test(body.date || "") || Number.isNaN(Date.parse(body.date))) errors.push("date must be YYYY-MM-DD");
  else if (body.date < today) errors.push("date cannot be in the past");
  if (!TIME_RE.test(body.time || "")) errors.push("time must be HH:MM (24-hour)");
  if (body.reason && String(body.reason).length > 300) errors.push("reason must be at most 300 characters");
  return errors;
}
module.exports = { validateRegistration, validateLogin, validateAppointment, EMAIL_RE, DATE_RE, TIME_RE };
