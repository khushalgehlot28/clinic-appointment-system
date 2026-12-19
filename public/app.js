"use strict";
const $ = (id) => document.getElementById(id);
let token = localStorage.getItem("clinicToken") || "";
let user = JSON.parse(localStorage.getItem("clinicUser") || "null");
let doctors = [];
function msg(text) { $("msg").textContent = text; }
async function api(path, options = {}) {
  const res = await fetch(path, { ...options, headers: { "Content-Type": "application/json",
    ...(token ? { Authorization: "Bearer " + token } : {}) } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || (data.errors || []).join("; ") || ("HTTP " + res.status));
  return data;
}
function renderAuth() {
  $("who").textContent = user ? `Signed in as ${user.name} (${user.role})` : "Not signed in";
  $("logoutBtn").hidden = !user;
}
async function loadDoctors() {
  doctors = (await api("/api/doctors")).doctors;
  $("doctor").innerHTML = doctors.map((d) =>
    `<option value="${d.id}">${d.name}${d.specialty ? " - " + d.specialty : ""}</option>`).join("");
}
async function loadAppointments() {
  if (!token) { $("list").innerHTML = "<li>Log in to see appointments.</li>"; return; }
  const { appointments } = await api("/api/appointments");
  $("list").innerHTML = appointments.length ? appointments.map((a) => {
    const doc = doctors.find((d) => d.id === a.doctorId);
    return `<li class="${a.status}"><strong>${a.date} ${a.time}</strong> with ${doc ? doc.name : "doctor"}
      ${a.reason ? "- " + a.reason : ""} (${a.status})
      ${a.status === "booked" ? `<button data-cancel="${a.id}">Cancel</button>` : ""}</li>`;
  }).join("") : "<li>No appointments yet.</li>";
  document.querySelectorAll("[data-cancel]").forEach((b) => b.onclick = async () => {
    try { await api(`/api/appointments/${b.dataset.cancel}/cancel`, { method: "POST" }); msg("Appointment cancelled."); loadAppointments(); }
    catch (e) { msg(e.message); }
  });
}
async function auth(path, extra = {}) {
  try {
    const data = await api(path, { method: "POST", body: JSON.stringify(
      { email: $("email").value, password: $("password").value, ...extra }) });
    token = data.token; user = data.user;
    localStorage.setItem("clinicToken", token); localStorage.setItem("clinicUser", JSON.stringify(user));
    renderAuth(); msg(`Welcome, ${user.name}.`); loadAppointments();
  } catch (e) { msg(e.message); }
}
$("loginBtn").onclick = () => auth("/api/auth/login");
$("registerBtn").onclick = () => auth("/api/auth/register", { name: $("name").value, role: "patient" });
$("logoutBtn").onclick = () => { token = ""; user = null; localStorage.clear(); renderAuth(); loadAppointments(); msg("Logged out."); };
$("bookBtn").onclick = async () => {
  if (!token) return msg("Please log in first.");
  try {
    await api("/api/appointments", { method: "POST", body: JSON.stringify(
      { doctorId: $("doctor").value, date: $("date").value, time: $("time").value, reason: $("reason").value }) });
    msg("Appointment booked."); loadAppointments();
  } catch (e) { msg(e.message); }
};
$("refreshBtn").onclick = () => loadAppointments().catch((e) => msg(e.message));
$("date").value = new Date(Date.now() + 864e5).toISOString().slice(0, 10);
renderAuth(); loadDoctors().then(loadAppointments).catch((e) => msg(e.message));
