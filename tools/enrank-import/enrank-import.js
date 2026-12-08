#!/usr/bin/env node
// Imports EN Rank events into the d4dj-server database through its API. Needs Node 18 or later.
//
//   node enrank-import.js               import new_event.jsonc, then clear it back to the template
//   node enrank-import.js --dry-run     only check new_event.jsonc; nothing is written or cleared
//   node enrank-import.js --edit 218    load event 218 (the id in event.html?id=218) into new_event.jsonc
//   node enrank-import.js --reset       clear new_event.jsonc back to the template
//   node enrank-import.js --pull [218]  fill event 218's finished days from the ranking server's daily
//                                       leaderboards (default: the newest event) into new_event.jsonc
//   node enrank-import.js --pull --import   the same, then import it straight away
//
// The API key is read from the ENRANK_API_KEY environment variable, or from .enrank-api-key next to
// this script (never committed); if neither is there, the script asks for it and can save it.
// ENRANK_SERVER overrides the server address. See README.md.

const fs = require("node:fs");
const path = require("node:path");
const readline = require("node:readline/promises");

const SERVER = (process.env.ENRANK_SERVER || "https://150-136-80-37.sslip.io").replace(/\/+$/, "");
const PAGES_SITE = "https://mirby.github.io/d4dj-stuff/enrank";
const EVENT_FILE = path.join(__dirname, "new_event.jsonc");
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

// The template is JSONC: JSON plus // and /* */ comments and trailing commas (like VS Code's settings).
const TEMPLATE_TEXT = String.raw`// New EN Rank event: fill in the values, then run  node enrank-import.js
// Lines starting with // are comments and are ignored. Trailing commas are fine.
// To add several events at once, copy the whole { ... } block inside the [ ].
[
  {
    // Leave "id" out for a new event; it is matched by the "ID 229" in other_remarks.
    "name": "",                            // e.g. "Into the Night"
    "type": "",                            // Bingo, Medley, Poker, Raid, Slots, Growth or Rave
    "start_time": "YYYY-MM-DD HH:MM:SS",   // UTC, e.g. "2026-12-15 02:00:00"
    "end_time": "YYYY-MM-DD HH:MM:SS",     // UTC, e.g. "2026-12-22 07:59:00"
    "bonus_style": "",                     // Cool, Cute, Elegant, Party, Street or None
    "bonus_members": "",                   // e.g. "Rika, Marika, Saori, Dalia", or None
    "bonus_parameter": "",                 // Heart, Physical, Technical or None
    "other_remarks": "ID ",                // in-game event ID, e.g. "ID 229"
    "banner_url": "",                      // e.g. "https://d4dj-images.pages.dev/screenshots/229_home.JPG"
    "bonus_url": "",                       // e.g. "https://d4dj-images.pages.dev/screenshots/229_bonus.jpg"
    "daily_ranks": [
      // One row per day. Days left at 0 points at the end are skipped, so this empty Day 1 is fine.
      { "day": 1, "t1_points": 0, "t1_name": "", "t10_points": 0, "t10_name": "", "t50_points": 0, "t50_name": "", "t100_points": 0, "t100_name": "", "t1000_points": 0, "t1000_name": "" },
      // { "day": 2, "t1_points": 1234567, "t1_name": "Player", "t10_points": 0, "t10_name": "", "t50_points": 0, "t50_name": "", "t100_points": 0, "t100_name": "", "t1000_points": 0, "t1000_name": "" },
    ],
    "rank_images": [
      /*{
        "url": "https://d4dj-images.pages.dev/screenshots/35_4.PNG"
      },*/
    ]
  }
]
`;

// Removes // and /* */ comments and trailing commas, leaving strings (and the // in URLs) alone.
// Comments go first, so a comma followed only by commented lines still counts as trailing.
const stripJsonc = (text) => stripTrailingCommas(stripComments(text));
const stripTrailingCommas = (text) => stripPass(text, false);
const stripComments = (text) => stripPass(text, true);
const stripPass = (text, comments) => {
  let out = "";
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === '"') {
      let j = i + 1;
      while (j < text.length && text[j] !== '"') j += text[j] === "\\" ? 2 : 1;
      out += text.slice(i, j + 1);
      i = j;
    } else if (!comments) {
      if (ch === ",") {
        let j = i + 1;
        while (j < text.length && /\s/.test(text[j])) j += 1;
        if (text[j] !== "]" && text[j] !== "}") out += ch;
      } else {
        out += ch;
      }
    } else if (ch === "/" && text[i + 1] === "/") {
      while (i < text.length && text[i] !== "\n") i += 1;
      out += "\n";
    } else if (ch === "/" && text[i + 1] === "*") {
      const end = text.indexOf("*/", i + 2);
      i = end === -1 ? text.length : end + 1;
      out += " ";
    } else {
      out += ch;
    }
  }
  return out;
};
const parseJsonc = (text) => JSON.parse(stripJsonc(text.charCodeAt(0) === 0xfeff ? text.slice(1) : text));

const TEMPLATE = parseJsonc(TEMPLATE_TEXT);
const toJson = (value) => `${JSON.stringify(value, null, 2)}\n`;
const writeTemplate = () => fs.writeFileSync(EVENT_FILE, TEMPLATE_TEXT);
// True when the file holds the same values as the template (its comments may differ).
const isTemplate = (text) => {
  try {
    return JSON.stringify(parseJsonc(text)) === JSON.stringify(TEMPLATE);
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
    return parseJsonc(text);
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
// "2026-12-06T02:00:00.000Z" -> "2026-12-06 02:00:00" (UTC)
const utc = (value) => {
  const d = new Date(value);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} `
    + `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
};

// Turns an event from the API back into the import format, so it can be changed and re-imported.
const toImportFormat = (event) => ({
  id: event.id,
  name: event.name,
  type: event.type,
  start_time: utc(event.start_time),
  end_time: utc(event.end_time),
  bonus_style: event.bonus_style || "None",
  bonus_members: event.bonus_members.length ? event.bonus_members.join(", ") : "None",
  bonus_parameter: event.bonus_parameter || "None",
  other_remarks: event.remarks || `ID ${event.game_event_id}`,
  banner_url: event.banner_url || "",
  bonus_url: event.bonus_url || "",
  daily_ranks: event.days.map((day) => {
    const row = { day: day.day };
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
  event.daily_ranks.push(emptyDay(event.daily_ranks.length + 1));
  const header = `// Event ${id} from the site. Change what you need, then run  node enrank-import.js\n`
    + "// Keep \"id\" so this replaces the event. The empty last day is skipped unless you fill it in.\n";
  fs.writeFileSync(EVENT_FILE, header + toJson([event]));
  process.stdout.write(`Loaded event ${id} (${event.name}) into ${path.basename(EVENT_FILE)}. Edit it, then run: node enrank-import.js\n`);
};

const DAY_MS = 24 * 60 * 60 * 1000;

const getJson = async (url, what) => {
  const result = await request(url);
  if (!result.ok) fail(`Could not load ${what} (${result.status}): ${result.body.error || "unknown error"}`);
  return result.body;
};

// Fills an event's days from the server's daily leaderboards (/event/leaderboard?en=true), which the
// ranking collector keeps for the running EN event: leaderboardid 1 is Day 1, and so on. Only days
// that are over are taken, since a running day's scores still change. The server numbers EN events
// differently from the "ID" in other_remarks, so the event is found by its start time.
const pullEvent = async (id, { force }) => {
  if (id !== undefined && !/^\d+$/.test(id)) fail("Usage: node enrank-import.js --pull [id]  (the id in event.html?id=...; default: the newest event)");
  if (fs.existsSync(EVENT_FILE) && !force && !isTemplate(fs.readFileSync(EVENT_FILE, "utf8"))) {
    fail(`${path.basename(EVENT_FILE)} has changes that were not imported. Import them, or add --force to overwrite.`);
  }
  if (id === undefined) {
    const list = await getJson(`${SERVER}/enrank/api/events`, "the event list");
    if (!list.events?.length) fail("There are no events yet.");
    id = String(list.events[0].id);
  }
  const result = await request(`${SERVER}/enrank/api/events/${id}`);
  if (result.status === 404) fail(`There is no event ${id}.`);
  if (!result.ok) fail(`Could not load event ${id} (${result.status}): ${result.body.error || "unknown error"}`);
  const source = result.body;
  const event = toImportFormat(source);

  const start = Date.parse(source.start_time);
  const end = Date.parse(source.end_time);
  const serverEvents = await getJson(`${SERVER}/ev?all=true&en=true`, "the server's EN events");
  const match = serverEvents.find((e) => Date.parse(e.startdate) === start);
  if (!match) fail(`No EN event on the ranking server starts at ${utc(start)} UTC (event ${id}'s start time).`);

  const rows = await getJson(`${SERVER}/event/leaderboard?en=true&eventId=${match.eventid}`, "the daily leaderboards");
  if (!rows.length) fail(`The ranking server has no daily leaderboards for EN event ${match.eventid} (${match.name}).`);
  // One leaderboard type per event in practice; if there are several, use the one with the most days.
  const byType = new Map();
  for (const row of rows) {
    const type = String(row.leaderboardtype);
    if (!byType.has(type)) byType.set(type, new Map());
    const boards = byType.get(type);
    const day = Number(row.leaderboardid);
    if (!boards.has(day)) boards.set(day, []);
    boards.get(day).push(row);
  }
  const [type, boards] = [...byType].sort((a, b) => b[1].size - a[1].size)[0];

  const now = Date.now();
  const days = new Map(event.daily_ranks.map((row) => [row.day, row]));
  const notes = [];
  for (const day of [...boards.keys()].sort((a, b) => a - b)) {
    const over = now >= Math.min(start + day * DAY_MS, end);
    if (!over) {
      notes.push(`Day ${day}: still running, not taken yet`);
      continue;
    }
    const before = days.get(day);
    const row = { ...(before || emptyDay(day)) };
    const missing = [];
    for (const tier of TIERS) {
      const entry = boards.get(day).find((r) => Number(r.rank) === tier);
      if (!entry) {
        missing.push(tier);
        continue;
      }
      row[`t${tier}_points`] = Number(entry.points);
      row[`t${tier}_name`] = (entry.name || "").trim();
    }
    days.set(day, row);
    const status = !before ? "added" : JSON.stringify(before) === JSON.stringify(row) ? "unchanged" : "updated";
    notes.push(`Day ${day}: ${status}${missing.length ? ` (no T${missing.join(", T")} on the server; kept as it was)` : ""}`);
  }
  event.daily_ranks = [...days.values()].sort((a, b) => a.day - b.day);

  const header = `// Event ${id} with daily ranks from the ranking server (EN event ${match.eventid}, leaderboard type ${type}).\n`
    + "// Check it, then run  node enrank-import.js   Keep \"id\" so this replaces the event.\n";
  fs.writeFileSync(EVENT_FILE, header + toJson([event]));
  process.stdout.write(`Event ${id}: ${event.name} (ranking server EN event ${match.eventid})\n`);
  for (const note of notes) process.stdout.write(`  ${note}\n`);
  const changed = notes.some((note) => / (added|updated)/.test(note));
  process.stdout.write(changed
    ? `Written to ${path.basename(EVENT_FILE)}.\n`
    : `Nothing new; ${path.basename(EVENT_FILE)} holds the event as it is.\n`);
  return changed;
};

const main = async (argv) => {
  if (argv.includes("--help") || argv.includes("-h")) {
    process.stdout.write(fs.readFileSync(__filename, "utf8").split("\n").slice(1, 14).map((l) => l.replace(/^\/\/ ?/, "")).join("\n") + "\n");
    return;
  }
  if (argv.includes("--reset")) {
    writeTemplate();
    process.stdout.write(`${path.basename(EVENT_FILE)} is back to the empty template.\n`);
    return;
  }
  const pullAt = argv.indexOf("--pull");
  if (pullAt !== -1) {
    const next = argv[pullAt + 1];
    const changed = await pullEvent(next && !next.startsWith("--") ? next : undefined, { force: argv.includes("--force") });
    if (changed && argv.includes("--import")) await importFile({ dryRun: false });
    else if (!changed && argv.includes("--import")) writeTemplate();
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
