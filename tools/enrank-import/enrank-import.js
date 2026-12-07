#!/usr/bin/env node
// Imports EN Rank events into the d4dj-server database through its API. Needs Node 18 or later.
//
//   node enrank-import.js               import new_event.json, then clear it back to the template
//   node enrank-import.js --dry-run     only check new_event.json; nothing is written or cleared
//   node enrank-import.js --edit 218    load event 218 (the id in event.html?id=218) into new_event.json
//   node enrank-import.js --reset       clear new_event.json back to the template
//
// The API key is read from the ENRANK_API_KEY environment variable, or from .enrank-api-key next to
// this script (never committed); if neither is there, the script asks for it and can save it.
// ENRANK_SERVER overrides the server address. See README.md.

const fs = require("node:fs");
const path = require("node:path");
const readline = require("node:readline/promises");

const SERVER = (process.env.ENRANK_SERVER || "https://150-136-80-37.sslip.io").replace(/\/+$/, "");
const PAGES_SITE = "https://mirby.github.io/d4dj-stuff/enrank";
const EVENT_FILE = path.join(__dirname, "new_event.json");
const KEY_FILE = path.join(__dirname, ".enrank-api-key");
const TIERS = [1, 10, 50, 100, 1000];

const emptyDay = (day) => {
  const row = { day };
  for (const tier of TIERS) {
    row[`t${tier}_points`] = 0;
    row[`t${tier}_name`] = "";
  }
  return row;
};

const TEMPLATE = [{
  name: "",
  type: "",
  start_time: "YYYY-MM-DD HH:MM:SS",
  end_time: "YYYY-MM-DD HH:MM:SS",
  bonus_style: "",
  bonus_members: "",
  bonus_parameter: "",
  other_remarks: "ID ",
  banner_url: "",
  bonus_url: "",
  daily_ranks: [emptyDay(1)],
  rank_images: [],
}];

const toJson = (value) => `${JSON.stringify(value, null, 2)}\n`;
const writeTemplate = () => fs.writeFileSync(EVENT_FILE, toJson(TEMPLATE));
const isTemplate = (text) => {
  try {
    return JSON.stringify(JSON.parse(text)) === JSON.stringify(TEMPLATE);
  } catch {
    return false;
  }
};

const fail = (message) => {
  process.stderr.write(`${message}\n`);
  process.exit(1);
};

const ask = async (question) => {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  try {
    return (await rl.question(question)).trim();
  } finally {
    rl.close();
  }
};

const apiKey = async () => {
  if (process.env.ENRANK_API_KEY) return { key: process.env.ENRANK_API_KEY.trim(), from: "ENRANK_API_KEY" };
  if (fs.existsSync(KEY_FILE)) return { key: fs.readFileSync(KEY_FILE, "utf8").trim(), from: KEY_FILE };
  const key = await ask("API key (from API_KEY in ~/d4dj-server/.env on the VM): ");
  if (!key) fail("No API key given.");
  if (/^y(es)?$/i.test(await ask("Save it in .enrank-api-key on this computer? (y/N) "))) {
    fs.writeFileSync(KEY_FILE, `${key}\n`, { mode: 0o600 });
    process.stdout.write(`Saved to ${KEY_FILE} (git ignores it).\n`);
  }
  return { key, from: "prompt" };
};

const request = async (url, options = {}) => {
  let response;
  try {
    response = await fetch(url, options);
  } catch (error) {
    fail(`Could not reach ${SERVER}: ${error.cause?.message || error.message}`);
  }
  const text = await response.text();
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    body = { error: text.trim() };
  }
  return { status: response.status, ok: response.ok, body };
};

// Tidies the file before sending: a single event becomes a list, members may be a list,
// screenshots may be plain URLs, and empty trailing days / blank screenshot rows are dropped
// (so the template's empty Day 1 does not become a real day).
const prepare = (parsed) => {
  const events = Array.isArray(parsed) ? parsed : [parsed];
  return events.map((event) => {
    const copy = { ...event };
    if (Array.isArray(copy.bonus_members)) copy.bonus_members = copy.bonus_members.join(", ");
    const days = [...(copy.daily_ranks || [])];
    const hasScore = (row) => TIERS.some((tier) => Number(row[`t${tier}_points`] || 0) > 0);
    while (days.length > 0 && !hasScore(days[days.length - 1])) days.pop();
    copy.daily_ranks = days;
    copy.rank_images = (copy.rank_images || [])
      .map((image) => (typeof image === "string" ? { url: image } : image))
      .filter((image) => image && String(image.url || "").trim() !== "");
    return copy;
  });
};

const readEventFile = () => {
  if (!fs.existsSync(EVENT_FILE)) {
    writeTemplate();
    fail(`Created ${EVENT_FILE}. Fill it in, then run this again.`);
  }
  const text = fs.readFileSync(EVENT_FILE, "utf8");
  if (isTemplate(text)) fail(`${path.basename(EVENT_FILE)} is still the empty template. Fill it in first.`);
  try {
    return JSON.parse(text);
  } catch (error) {
    fail(`${path.basename(EVENT_FILE)} is not valid JSON: ${error.message}`);
  }
};

const importFile = async ({ dryRun }) => {
  const events = prepare(readEventFile());
  const { key, from } = await apiKey();
  const result = await request(`${SERVER}/enrank/api/import${dryRun ? "?dryRun=1" : ""}`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": key },
    body: JSON.stringify(events),
  });
  if (result.status === 401) {
    fail(`The server rejected the API key${from === KEY_FILE ? ` in ${KEY_FILE}; fix or delete that file` : ""}.`);
  }
  if (!result.ok) fail(`Import ${dryRun ? "check " : ""}failed (${result.status}): ${result.body.error || "unknown error"}`);

  const { summary, events: imported } = result.body;
  process.stdout.write(`${dryRun ? "Dry run, nothing written" : "Imported"}: ${summary}\n`);
  for (const event of imported) {
    process.stdout.write(`  ${event.id}  ID ${event.game_event_id}  ${event.name}\n`);
    if (!dryRun) process.stdout.write(`      ${PAGES_SITE}/event.html?id=${event.id}\n`);
  }
  if (!dryRun) {
    writeTemplate();
    process.stdout.write(`${path.basename(EVENT_FILE)} is cleared for the next event.\n`);
  }
};

const pad = (n) => String(n).padStart(2, "0");
const utc = (value, withSeconds) => {
  if (!value) return "";
  const d = new Date(value);
  const date = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  const time = `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
  return withSeconds ? `${date} ${time}:${pad(d.getUTCSeconds())}` : `${date}T${time}`;
};

// Turns an event from the API back into the import format, so it can be changed and re-imported.
const toImportFormat = (event) => ({
  id: event.id,
  name: event.name,
  type: event.type,
  start_time: utc(event.start_time, true),
  end_time: utc(event.end_time, true),
  bonus_style: event.bonus_style || "None",
  bonus_members: event.bonus_members.length ? event.bonus_members.join(", ") : "None",
  bonus_parameter: event.bonus_parameter || "None",
  other_remarks: event.remarks || `ID ${event.game_event_id}`,
  banner_url: event.banner_url || "",
  bonus_url: event.bonus_url || "",
  daily_ranks: event.days.map((day) => {
    const row = { day: day.day, start_time: utc(day.start_time, false), end_time: utc(day.end_time, false) };
    for (const tier of TIERS) {
      const entry = day.ranks.find((rank) => rank.rank === tier);
      row[`t${tier}_points`] = entry ? entry.points : 0;
      row[`t${tier}_name`] = entry?.player_name || "";
    }
    return row;
  }),
  rank_images: event.images.map((image) => ({ url: image.url })),
});

const editEvent = async (id, force) => {
  if (!/^\d+$/.test(id || "")) fail("Usage: node enrank-import.js --edit <id>  (the id in event.html?id=...)");
  if (fs.existsSync(EVENT_FILE) && !force && !isTemplate(fs.readFileSync(EVENT_FILE, "utf8"))) {
    fail(`${path.basename(EVENT_FILE)} has changes that were not imported. Import them, or add --force to overwrite.`);
  }
  const result = await request(`${SERVER}/enrank/api/events/${id}`);
  if (result.status === 404) fail(`There is no event ${id}.`);
  if (!result.ok) fail(`Could not load event ${id} (${result.status}): ${result.body.error || "unknown error"}`);
  const event = toImportFormat(result.body);
  // Leave an empty next day ready to fill in.
  event.daily_ranks.push({ ...emptyDay(event.daily_ranks.length + 1), start_time: "", end_time: "" });
  fs.writeFileSync(EVENT_FILE, toJson([event]));
  process.stdout.write(`Loaded event ${id} (${event.name}) into ${path.basename(EVENT_FILE)}. Edit it, then run: node enrank-import.js\n`);
};

const main = async (argv) => {
  if (argv.includes("--help") || argv.includes("-h")) {
    process.stdout.write(fs.readFileSync(__filename, "utf8").split("\n").slice(1, 11).map((l) => l.replace(/^\/\/ ?/, "")).join("\n") + "\n");
    return;
  }
  if (argv.includes("--reset")) {
    writeTemplate();
    process.stdout.write(`${path.basename(EVENT_FILE)} is back to the empty template.\n`);
    return;
  }
  const editAt = argv.indexOf("--edit");
  if (editAt !== -1) {
    await editEvent(argv[editAt + 1], argv.includes("--force"));
    return;
  }
  await importFile({ dryRun: argv.includes("--dry-run") });
};

main(process.argv.slice(2)).catch((error) => fail(error.stack || String(error)));
