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

// Time left until an event ends, e.g. "2d 5h 12m"; "" once it has ended.
const timeRemaining = (end, now = Date.now()) => {
  const minutes = Math.ceil((new Date(end).valueOf() - now) / 60000);
  if (minutes <= 0) return "";
  const d = Math.floor(minutes / 1440);
  const h = Math.floor((minutes % 1440) / 60);
  const m = minutes % 60;
  return [d ? `${d}d` : "", d || h ? `${h}h` : "", `${m}m`].filter(Boolean).join(" ");
};

// Keep every element with data-ends-at="<end time>" showing the time left, updated
// every 30 seconds. data-prefix is put in front ("Ends in "). When the event ends,
// the element shows data-ended-text, or is hidden (along with data-hide, a selector).
const startCountdowns = () => {
  const update = () => {
    document.querySelectorAll("[data-ends-at]").forEach((el) => {
      const left = timeRemaining(el.dataset.endsAt);
      if (left) {
        el.textContent = (el.dataset.prefix || "") + left;
      } else if (el.dataset.endedText) {
        el.textContent = el.dataset.endedText;
      } else {
        el.classList.add("d-none");
        if (el.dataset.hide) document.querySelectorAll(el.dataset.hide).forEach((x) => x.classList.add("d-none"));
      }
    });
  };
  update();
  clearInterval(startCountdowns.timer);
  startCountdowns.timer = setInterval(update, 30000);
};

// Bonus icons live in the d4dj-stuff GitHub Pages repo: type_<style>.png, param_<parameter>.png,
// icon_<member first name>.png and icon_none.png.
const ICON_BASE = "https://mirby.github.io/d4dj-stuff/icons";
const STYLES = ["cool", "cute", "elegant", "party", "street"];
const PARAMETERS = ["heart", "physical", "technical"];

// An <img> for one bonus value. If the file is missing it turns back into the plain label,
// or, when the label is already shown next to it (withLabel), it just disappears.
const bonusIcon = (file, label, { withLabel = false } = {}) => {
  const img = document.createElement("img");
  img.className = "bonus-icon";
  img.src = `${ICON_BASE}/${file}`;
  img.alt = withLabel ? "" : label;
  img.title = label;
  img.addEventListener("error", () => (withLabel ? img.remove() : img.replaceWith(document.createTextNode(label))), { once: true });
  return img;
};

const bonusLabel = (text) => Object.assign(document.createElement("span"), { className: "bonus-label", textContent: text });

// An icon with its text to the right: "Cool +20%" -> Cool icon, then "Cool +20%". Unknown values are text only.
const bonusWithIcon = (value, known, prefix) => {
  const key = /^\S+/.exec(value)?.[0].toLowerCase();
  if (!key || !known.includes(key)) return [bonusLabel(value)];
  return [bonusIcon(`${prefix}_${key}.png`, value, { withLabel: true }), bonusLabel(value)];
};

// "None" for an empty style or parameter bonus: the none icon with the word beside it.
const noBonus = () => [bonusIcon("icon_none.png", "None", { withLabel: true }), bonusLabel("None")];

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
    window.location.href = query ? `./index.html?search=${encodeURIComponent(query)}` : "./index.html";
  });
};
