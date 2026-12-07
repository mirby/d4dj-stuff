// Shared helpers for the EN Rank pages.

const TIERS = [1, 10, 50, 100, 1000];

// Set in config.js; no trailing slash.
const API = String(window.ENRANK_API || "api").replace(/\/+$/, "");

const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
}[c]));

// Only http(s) URLs end up in src/href attributes.
const safeUrl = (value) => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : "";
  } catch {
    return "";
  }
};

const pad = (n) => String(n).padStart(2, "0");

// Times are stored in UTC and shown in the visitor's own time zone, like the old site.
const formatTime = (value) => {
  const d = new Date(value);
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const durationHours = (start, end) => Math.round((new Date(end) - new Date(start)) / 3600000);

const eventStatus = (start, end, now = Date.now()) => {
  if (now < new Date(start).valueOf()) return { label: "Upcoming", css: "text-bg-info" };
  if (now <= new Date(end).valueOf()) return { label: "Ongoing", css: "text-bg-success" };
  return { label: "Ended", css: "text-bg-secondary" };
};

const formatPoints = (n) => Number(n).toLocaleString("en-US");

const fetchJson = async (url) => {
  const response = await fetch(url);
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || `Request failed (${response.status})`);
  return body;
};

const setupSearch = (initial = "") => {
  const form = document.getElementById("search-form");
  const input = document.getElementById("search");
  input.value = initial;
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const query = input.value.trim();
    window.location.href = query ? `./?search=${encodeURIComponent(query)}` : "./";
  });
};
