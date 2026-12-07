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

// Bonus icons live in the d4dj-stuff GitHub Pages repo: type_<style>.png, param_<parameter>.png,
// icon_<member first name>.png, icon_<event type>.png and icon_none.png.
const ICON_BASE = "https://mirby.github.io/d4dj-stuff/icons";
const STYLES = ["cool", "cute", "elegant", "party", "street"];
const PARAMETERS = ["heart", "physical", "technical"];
// Event types with an icon; others (Growth, Rave) show as text until their icons are added.
const EVENT_TYPES = ["bingo", "medley", "poker", "raid", "slots"];

// An <img> for one bonus value; if the file is missing it turns back into the plain label.
const bonusIcon = (file, label) => {
  const img = document.createElement("img");
  img.className = "bonus-icon";
  img.src = `${ICON_BASE}/${file}`;
  img.alt = label;
  img.title = label;
  img.addEventListener("error", () => img.replaceWith(document.createTextNode(label)), { once: true });
  return img;
};

// "Cool" -> Cool icon; "Cool +20%" -> Cool icon then "+20%"; unknown values stay as text.
const bonusWithIcon = (value, known, prefix) => {
  const match = /^(\S+)\s*(.*)$/.exec(value);
  const key = match && match[1].toLowerCase();
  if (!key || !known.includes(key)) return [document.createTextNode(value)];
  const parts = [bonusIcon(`${prefix}_${key}.png`, value)];
  if (match[2]) parts.push(Object.assign(document.createElement("span"), { className: "bonus-extra", textContent: match[2] }));
  return parts;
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
