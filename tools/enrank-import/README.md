# EN Rank import

Adds or updates events on the EN Rank site (https://mirby.github.io/d4dj-stuff/enrank/) by
sending them to the d4dj-server API. Works from any computer with [Node.js](https://nodejs.org/) 18
or later; nothing else to install.

## Add a new event

1. Fill in `new_event.jsonc` (see the fields below; the template's comments show examples).
2. Optional check, writes nothing: `node enrank-import.js --dry-run`
3. Import: `node enrank-import.js`

After a successful import the script prints the event's page link and clears `new_event.jsonc`
back to the empty template, ready for the next event.

The first run asks for the API key (`API_KEY` in `~/d4dj-server/.env` on the VM) and offers to
save it in `.enrank-api-key` in this folder. Git ignores that file, so it never ends up in this
public repo. You can also set the `ENRANK_API_KEY` environment variable instead.

## Pull daily ranks from the ranking server

The ranking collector stores each day's leaderboard for the running EN event on the server
(`/event/leaderboard?en=true`), so daily ranks no longer need typing in. Once the event exists here
(add it as above, with its start time), run:

```
node enrank-import.js --pull             # the newest event; or --pull 218 for event 218
node enrank-import.js                    # import what --pull wrote to new_event.jsonc
```

or both at once: `node enrank-import.js --pull --import`.

- Only days that are over are taken (a running day's scores still change), so run it once a day,
  or after the event ends to get the last day. Days already there are replaced by the server's values;
  each day is reported as added, updated or unchanged.
- The event is matched by its start time, because the server numbers EN events differently from
  the `ID` in `other_remarks`. If the start time is off, `--pull` says no event starts then.
- The server only has daily leaderboards for events the collector was running for (from EN event 258,
  the GROOMY revival, on). Older events still need `--edit`.

## Add days or screenshots to an event

Importing an event replaces it completely, so start from what is already there:

1. `node enrank-import.js --edit 218` loads event 218 (the number in `event.html?id=218`) into
   `new_event.jsonc`, with an empty next day already added.
2. Fill in the new day, screenshots or corrections.
3. `node enrank-import.js`

Empty days at the end are skipped, so an unfilled next day does no harm.
`--edit` will not overwrite a `new_event.jsonc` that has changes not yet imported; import them
first, or add `--force`. `node enrank-import.js --reset` clears the file by hand.

## Comments

`new_event.jsonc` is JSON with comments (the same format as VS Code's settings files): anything
after `//` on a line, or between `/*` and `*/`, is ignored, and a comma after the last item in a
list is fine. So you can keep notes in the file, or uncomment an example line and fill it in.
`//` inside a quoted value, like a URL, is part of the value, not a comment.

Comments are not kept: the server only receives the values, and the file goes back to the
standard template after an import.

## Fields

| Field | Example | Notes |
|---|---|---|
| `name` | `Fade to Monochrome ～A Flower Blooming～` | |
| `type` | `Poker` | Bingo, Medley, Poker, Raid, Slots, Growth, Rave |
| `start_time`, `end_time` | `2026-12-15 02:00:00` | **UTC**, `YYYY-MM-DD HH:MM:SS` |
| `bonus_style` | `Cute` | Cool, Cute, Elegant, Party, Street, or `None` |
| `bonus_members` | `Rinku, Maho, Muni, Rei` | First names, comma separated, or `None` |
| `bonus_parameter` | `Heart` | Heart, Physical, Technical, or `None` |
| `other_remarks` | `ID 229` | Must contain `ID` and the in-game event ID; more text may follow |
| `banner_url`, `bonus_url` | `https://d4dj-images.pages.dev/screenshots/229_home.JPG` | |
| `daily_ranks` | see below | One entry per day, numbered 1, 2, 3, … in order |
| `rank_images` | `[{ "url": "https://…/229_1.PNG" }]` | Final ranking screenshots in order; plain URL strings work too |

Each day has `day` (1, 2, 3, …) and `t1_points`, `t1_name`, `t10_points`, `t10_name`, `t50_…`,
`t100_…`, `t1000_…`. Leave a tier at `0` if it was not recorded.

You do not need an `id`: the server matches the in-game ID in `other_remarks` to an existing event,
or gives a new event the next number. `new_event.jsonc` may hold one event or a list of several.

## Other servers

`ENRANK_SERVER` changes where the script sends events (default `https://150-136-80-37.sslip.io`).
If the server's domain changes, update the default in `enrank-import.js` and `enrank/config.js`.
