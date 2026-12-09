// Chart-based score calculation for the Scoring tab.
//
// A JavaScript port of d4dj-utils' d4dj_utils/chart/score_calculator.py
// (get_chart_scoring_data + ChartScoringData.score), as used by miyu-bot's
// score command. Chart data comes from songCharts.js
// (tools/song-charts/export_song_charts.py).
//
// The game computes in 32-bit floats; Math.fround stands in for Python's f32().

var f32 = Math.fround;

var AUTOPLAY_MULTIPLIER = f32(17 / 20);
var DISABLE_SOFLAN_MULTIPLIER = f32(20 / 21);

// Combo multiplier by combo count (notes already hit), capped at index 700.
var COMBO_MULTIPLIERS = (function() {
    var tiers = [[1.0, 20], [1.01, 30], [1.02, 50], [1.03, 50], [1.04, 50], [1.05, 50],
                 [1.06, 50], [1.07, 100], [1.08, 100], [1.09, 100], [1.10, 100], [1.11, 1]];
    var list = [];
    tiers.forEach(function(t) { for (var i = 0; i < t[1]; i++) list.push(t[0]); });
    return list;
})();

// From this combo count, Combo Boost's extra (500+ combo) bonus applies.
var LONG_COMBO_COUNT = 500;

/*
    Walk the chart once and count notes by (Groovy Time active, combo multiplier,
    set of active skills). Depends only on the chart and the skill durations
    (seconds, one per skill trigger), not on power, so the result can be reused.
*/
function getChartScoringData(chart, skillDurations) {
    // Events at the same time run in the order they were added, like the
    // Python Timeline: skill starts/ends, then Groovy Time, then notes.
    var events = [];
    function add(time, kind, index) {
        events.push({ time: time, order: events.length, kind: kind, index: index });
    }
    chart.skillTimes.forEach(function(t, i) {
        add(t, "skillStart", i);
        add(t + skillDurations[i], "skillEnd", i);
    });
    add(chart.feverStart, "feverStart");
    add(chart.feverEnd, "feverEnd");
    chart.noteTimes.forEach(function(t) { add(t, "note"); });
    events.sort(function(a, b) { return a.time - b.time || a.order - b.order; });

    var activeSkills = new Set();
    var feverActive = false;
    var combo = 0;
    var counts = new Map();
    events.forEach(function(e) {
        if (e.kind === "skillStart") {
            activeSkills.add(e.index);
        } else if (e.kind === "skillEnd") {
            activeSkills.delete(e.index);
        } else if (e.kind === "feverStart") {
            feverActive = true;
        } else if (e.kind === "feverEnd") {
            feverActive = false;
        } else {
            var comboMultiplier = COMBO_MULTIPLIERS[Math.min(combo, 700)];
            var skills = Array.from(activeSkills).sort(function(a, b) { return a - b; });
            var key = (feverActive ? 1 : 0) + "|" + comboMultiplier + "|" + skills.join(",");
            var entry = counts.get(key);
            if (!entry) {
                entry = { feverActive: feverActive, comboMultiplier: comboMultiplier, skills: skills, count: 0 };
                counts.set(key, entry);
            }
            entry.count++;
            combo++;
        }
    });

    var noteCount = chart.noteTimes.length;
    var feverMultiplier = 1.0;
    var feverNotes = chart.noteTimes.filter(function(t) {
        return chart.feverStart <= t && t < chart.feverEnd;
    }).length;
    if (feverNotes) {
        var feverNoteFraction = f32(feverNotes / noteCount);
        feverMultiplier = f32(Math.pow(f32(0.28 / feverNoteFraction), 0.6));
        feverMultiplier = f32(Math.max(1.1, Math.min(2 * feverMultiplier, 5.0)));
    }

    return {
        baseScore: function(power) {
            return f32(f32(1 + f32(0.01 * f32(f32(chart.level) - 5))) * f32(power * 3) / noteCount);
        },
        feverMultiplier: feverMultiplier,
        entries: Array.from(counts.values()),
    };
}

/*
    Total score for a full combo. skills: [{scoreUpRate, perfectScoreUpRate}] in
    percent, one per skill trigger. Rates below are fractions (0.05 = 5%).
*/
function scoreChart(data, opts) {
    var skills = opts.skills;
    var autoplay = !!opts.autoplay;
    var enableFever = opts.enableFever !== false;
    var feverScoreUp = opts.feverScoreUp || 0;
    var passiveScoreUp = opts.passiveScoreUp || 0;
    var autoScoreUp = opts.autoScoreUp || 0;
    var manualScoreUp = opts.manualScoreUp || 0;
    var comboScoreUp = opts.comboScoreUp || 0;
    var longComboScoreUp = opts.longComboScoreUp || 0;
    var comboBonusMultiplier = opts.enableComboBonus === false ? 0.0 : 1.0;

    if (autoplay) {
        comboBonusMultiplier = 0.0;
        longComboScoreUp = 0.0;
    } else {
        comboBonusMultiplier = f32(comboBonusMultiplier);
    }
    var longComboThreshold = COMBO_MULTIPLIERS[LONG_COMBO_COUNT];
    var baseScore = data.baseScore(opts.power);
    var feverMultiplier = enableFever ? f32(data.feverMultiplier * f32(1.0 + feverScoreUp)) : 1.0;

    var total = 0;
    data.entries.forEach(function(e) {
        var scoreUpRate = 0;
        var perfectScoreUpRate = 0;
        e.skills.forEach(function(i) {
            scoreUpRate += skills[i].scoreUpRate;
            if (!autoplay) perfectScoreUpRate += skills[i].perfectScoreUpRate || 0;
        });
        var multiplier = f32(f32((scoreUpRate + perfectScoreUpRate) * 0.01) + 1.0);
        if (e.feverActive) {
            multiplier = f32(multiplier * feverMultiplier);
        }
        if (opts.disableSoflan) {
            multiplier = f32(multiplier * DISABLE_SOFLAN_MULTIPLIER);
        }
        multiplier = f32(multiplier * f32(1.0 + passiveScoreUp));
        if (autoplay) {
            multiplier = f32(f32(multiplier * f32(1.0 + autoScoreUp)) * AUTOPLAY_MULTIPLIER);
        } else {
            multiplier = f32(multiplier * f32(1.0 + manualScoreUp));
        }
        var comboUp = comboScoreUp;
        if (e.comboMultiplier >= longComboThreshold) {
            comboUp += longComboScoreUp;
        }
        var comboMultiplier = f32(f32(f32(f32(e.comboMultiplier - 1.0) * comboBonusMultiplier) + 1.0) + f32(comboUp));
        total += Math.floor(f32(f32(comboMultiplier * baseScore) * multiplier)) * e.count;
    });
    return total;
}

// Cache scoring data per chart and skill durations (it doesn't depend on power).
var chartScoringCache = new Map();
function getCachedScoringData(chart, skillDurations) {
    var key = chart.id + "|" + skillDurations.join(",");
    if (!chartScoringCache.has(key)) {
        chartScoringCache.set(key, getChartScoringData(chart, skillDurations));
    }
    return chartScoringCache.get(key);
}

function getSongChart(id) {
    return songCharts.find(function(c) { return String(c.id) === String(id); });
}
