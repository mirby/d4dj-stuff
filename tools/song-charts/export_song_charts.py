"""Export the charts the Team Builder's Scoring tab uses into ep-calc/songCharts.js.

The Scoring tab scores songs in the browser with a port of d4dj-utils'
score_calculator (ep-calc/chartScorer.js). That only needs, per chart:
note times, the 5 skill trigger times, the Groovy Time window and the level.

Usage (from this folder):
    python export_song_charts.py --assets <path to assets/jp> --d4dj-utils <path to the d4dj-utils repo>

Needs the d4dj-utils Python packages msgpack, numpy, pillow, scipy, pytz and lz4.
Single songs don't need d4dj-utils' private "extended" submodule (the bits of it
needed are below). The Medley chart does: it is built with Chart.create_mix, like
miyu-bot's mix command. Pass --extended <d4dj-extended checkout> if it isn't
installed as d4dj-utils' submodule.

Example:
    python export_song_charts.py --assets C:/Users/mikek/Documents/miyu-next/assets/jp
        --d4dj-utils C:/Users/mikek/Documents/d4dj-utils --extended C:/Users/mikek/Documents/d4dj-extended
"""

import argparse
import itertools
import json
import sys
from pathlib import Path

# Songs offered on the Scoring tab: (music id, difficulty name)
SONGS = [
    (420001, "Expert"),   # CAT'S EYE
    (310002, "Expert"),   # Here's the light
    (5030054, "Expert"),  # LOVE AND DEVIL
]

# Medleys: (id, display name, [(music id, difficulty)] x4). Sections are
# Begin, Middle, Middle, End, as in miyu-bot's mix command.
MEDLEYS = [
    ("medley-directdrive-x4", "Direct Drive x4", [(110002, "Expert")] * 4),
]

DISPLAY_NAMES = {
    420001: "Cat's Eye",
    310002: "Here's the Light",
    5030054: "LOVE AND DEVIL",
}


# ---- Skill trigger times --------------------------------------------------
# Same rule as miyu-next (assets/chart/CompleteChart.kt getSkillTimes):
# charts mark some skill times; there are always 5 skills, so extra marks are
# dropped (keeping the most even spacing) and missing ones are spread evenly
# into the gaps.

def _gaps(times, start, end):
    points = [start, *times, end]
    return [b - a for a, b in zip(points, points[1:])]


def _variance(values):
    mean = sum(values) / len(values)
    return sum((mean - v) ** 2 for v in values) / len(values)


def _distribution_patterns(total, length):
    if length == 0:
        if total == 0:
            yield []
        return
    if length == 1:
        yield [total]
        return
    for i in range(total + 1):
        for rest in _distribution_patterns(total - i, length - 1):
            yield [i, *rest]


def _combinations_kotlin_order(items, size):
    # Kotlin's combinations() order matters only for ties in minByOrNull; mirror it.
    if size <= 0:
        yield []
    elif size > len(items):
        return
    elif size == len(items):
        yield list(items)
    else:
        first, remaining = items[:1], items[1:]
        yield from _combinations_kotlin_order(remaining, size)
        for combo in _combinations_kotlin_order(remaining, size - 1):
            yield first + combo


def get_skill_times(fixed, start, end):
    fixed = list(fixed)
    if len(fixed) > 5:
        return min(_combinations_kotlin_order(fixed, 5), key=lambda c: _variance(_gaps(c, start, end)))
    if len(fixed) == 5:
        return fixed
    gaps = _gaps(fixed, start, end)
    best = min(
        _distribution_patterns(5 - len(fixed), len(fixed) + 1),
        key=lambda p: _variance([gap / (count + 1) for count, gap in zip(p, gaps)]),
    )
    results = []
    for i, (count, gap) in enumerate(zip(best, gaps)):
        border = fixed[i - 1] if i > 0 else start
        if i > 0:
            results.append(border)
        inside = gap / (count + 1)
        results.extend(border + inside * j for j in range(1, count + 1))
    return results


def export_chart(chart_master, music_id):
    from d4dj_utils.chart.chart import Chart, ChartCommonData

    music = chart_master.music
    duration = music.duration
    with chart_master.chart_path.open("rb") as f:
        chart = Chart.from_msgpack(f.read(), None)
    try:
        with chart_master.common_data_path.open("rb") as f:
            common = ChartCommonData.from_msgpack(f.read())
        fixed_skill_times, fever_time = common.skill_times, common.fever_time
    except FileNotFoundError:
        fixed_skill_times, fever_time = [], duration * 0.7

    return {
        "id": chart_master.id,
        "musicId": music_id,
        "name": DISPLAY_NAMES.get(music_id, music.name),
        "difficulty": chart_master.difficulty.name,
        "level": chart_master.level,
        "skillTimes": [round(t, 4) for t in get_skill_times(fixed_skill_times, 0.0, duration)],
        "feverStart": round(fever_time, 4),
        "feverEnd": round(fever_time + 0.25 * duration, 4),
        "noteTimes": [round(n.time, 4) for n in chart.notes],
    }


def export_medley(assets, medley_id, name, parts):
    from d4dj_utils.chart.chart import Chart
    from d4dj_utils.master.chart_master import ChartDifficulty

    songs = [assets.music_master[music_id] for music_id, _ in parts]
    diffs = [ChartDifficulty[difficulty] for _, difficulty in parts]

    # Same hidden-mix handling as miyu-bot's mix command
    song_ids = tuple(song.id for song in songs)
    mix_masters = None
    hidden = next((m.details for m in assets.hidden_music_mix_master.values()
                   if m.trigger_music_ids == song_ids), None)
    if hidden:
        originals = [song.mix_info[section] for song, section in zip(songs, [1, 2, 2, 3])]
        mix_masters = [h.apply_to(m) for h, m in zip(hidden, originals)]

    mix = Chart.create_mix(songs, diffs, mix_masters)
    info = mix.info
    return {
        "id": medley_id,
        "medley": True,
        "name": name,
        "difficulty": "/".join(d.name for d in diffs),
        "level": info.level,
        "skillTimes": [round(t, 4) for t in info.skill_times],
        "feverStart": round(info.fever_start, 4),
        "feverEnd": round(info.fever_end, 4),
        "noteTimes": [round(n.time, 4) for n in mix.notes],
    }


def load_extended(path):
    """Make a separate d4dj-extended checkout importable as d4dj_utils.extended."""
    import importlib.util

    import d4dj_utils

    path = Path(path)
    spec = importlib.util.spec_from_file_location(
        "d4dj_utils.extended", path / "__init__.py", submodule_search_locations=[str(path)]
    )
    module = importlib.util.module_from_spec(spec)
    sys.modules["d4dj_utils.extended"] = module
    d4dj_utils.extended = module
    spec.loader.exec_module(module)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--assets", required=True, help="the assets/jp folder (with Master/ and ondemand/chart/)")
    parser.add_argument("--d4dj-utils", required=True, help="the d4dj-utils repo folder")
    parser.add_argument("--extended", help="a d4dj-extended checkout, if it isn't installed as d4dj-utils' submodule")
    parser.add_argument("--out", default=str(Path(__file__).resolve().parents[2] / "ep-calc" / "songCharts.js"))
    args = parser.parse_args()

    sys.path.insert(0, args.d4dj_utils)
    if args.extended:
        load_extended(args.extended)
    import pytz
    from d4dj_utils.master.asset_manager import AssetManager
    from d4dj_utils.master.chart_master import ChartDifficulty

    assets = AssetManager(args.assets, timezone=pytz.timezone("Asia/Tokyo"), drop_extra_fields=True)
    charts = []
    for music_id, difficulty in SONGS:
        music = assets.music_master[music_id]
        chart_master = music.charts[ChartDifficulty[difficulty]]
        data = export_chart(chart_master, music_id)
        charts.append(data)
        print(f"{data['name']} [{difficulty}] level {data['level']}: {len(data['noteTimes'])} notes")

    for medley_id, name, parts in MEDLEYS:
        try:
            data = export_medley(assets, medley_id, name, parts)
        except RuntimeError as e:
            # The Scoring tab needs the medley, so don't write a file without it
            sys.exit(f"Can't build medley {name}: {e} Pass --extended <d4dj-extended checkout>. Nothing written.")
        charts.append(data)
        print(f"{name} level {data['level']}: {len(data['noteTimes'])} notes, "
              f"skills {data['skillTimes']}, Groovy Time {data['feverStart']}-{data['feverEnd']}")

    body = json.dumps(charts, ensure_ascii=False, separators=(",", ":"))
    Path(args.out).write_text(
        "// Generated by tools/song-charts/export_song_charts.py - do not edit by hand.\n"
        "// Chart data for the Scoring tab's songs (see chartScorer.js).\n"
        f"var songCharts = {body};\n",
        encoding="utf-8",
    )
    print(f"Wrote {args.out}")


if __name__ == "__main__":
    main()
