jQuery(function($) {
    $('#calculateteam').on('click', function() {
        // TODO add validations for all the input fields
        calcByPower();
    });

    $('#calculatescore').on('click', function() {
        calcByScore();
    });

    $('#importteam').on('click', function() {
        importTeam();
    });

    $('#importteam2').on('click', function() {
        importTeam2();
    });

    // Songs offered for chart-based scoring (songCharts.js)
    var songSelect = document.getElementById("songsel");
    songCharts.filter(function(chart) { return !chart.medley; }).forEach(function(chart) {
        var option = document.createElement("option");
        option.value = chart.id;
        option.text = chart.name;
        option.setAttribute("data-content", chart.name + " <span class='text-body-secondary small'>" + chart.difficulty + " " + chart.level + "</span>");
        songSelect.appendChild(option);
    });
    // storage.js may already have turned this into a picker before the options existed
    $('#songsel').selectpicker('refresh');
});

const partners = {
    airi: 'mana',
    mana: 'airi',
    shano: 'toka',
    toka: 'shano',
    kyoko: 'shinobu',
    shinobu: 'kyoko',
    esora: 'yuka',
    yuka: 'esora',
    tsubaki: 'aoi',
    nagisa: 'hiiro',
    hiiro: 'nagisa',
    aoi: 'tsubaki',
    michiru: 'lumina',
    lumina: 'michiru',
    kokoa: 'hayate',
    hayate: 'kokoa'
};

function calcByPower() {

    // Remove the old table rows
    var node = document.getElementById("outputtbody");
    while (node.hasChildNodes()) {
        node.removeChild(node.lastChild);
    }

    var node = document.getElementById("outputtbody2");
    while (node.hasChildNodes()) {
        node.removeChild(node.lastChild);
    }

    // Calculate the score based on the event type
    var type = document.getElementById("eventsel").value.toLowerCase();
    var scoreMap = calculateScore(type);
    var score = 0;
    
    if (type === "bingo") {
        score = scoreMap.get("scoreSolo2");
    } else {
        score = scoreMap.get("score");
    }
    
    var bonus = (parseInt(document.getElementById("teambonus").value) / 100) + 1;
    var param = (parseInt(document.getElementById("paramselout").value) / 100) + 1;
    var volts = parseInt(document.getElementById("voltsel").value);
    var roomscore = parseInt(document.getElementById("roomscorein").value);
    if (isNaN(roomscore) || roomscore == 0) {
        roomscore = score * 4;
    }

    var valueMap = calculateEp(type, scoreMap, bonus, param, volts, roomscore);

    var table = document.getElementById("outputtable");
    valueMap.forEach(function(value, key) {
        insertRow(table, key, value);
    });

    insertRow(table, "Song", scoreMap.get("song"));
    insertRow(table, "Event Type", type.charAt(0).toUpperCase() + type.slice(1));
}

function calcByScore() {

    // Remove the old table rows
    var node = document.getElementById("outputtbody");
    while (node.hasChildNodes()) {
        node.removeChild(node.lastChild);
    }

    var node = document.getElementById("outputtbody2");
    while (node.hasChildNodes()) {
        node.removeChild(node.lastChild);
    }

    // Get values
    var score = parseInt(document.getElementById("scorein").value);
    var bonus = (parseInt(document.getElementById("teambonus2").value) / 100) + 1;
    var param = (parseInt(document.getElementById("paramselout2").value) / 100) + 1;
    var volts = parseInt(document.getElementById("voltsel2").value);
    var type = document.getElementById("eventsel2").value.toLowerCase();
    var roomscore = parseInt(document.getElementById("roomscorein2").value);
    if (isNaN(roomscore) || roomscore == 0) {
        roomscore = score * 4;
    }

    var valueMap = calculateEpScore(type, score, bonus, param, volts, roomscore);

    var table = document.getElementById("outputtable2");
    valueMap.forEach(function(value, key) {
        insertRow(table, key, value);
    });

    insertRow(table, "Event Type", type.charAt(0).toUpperCase() + type.slice(1));
}

function calculateEp(type, scoreMap, bonus, param, volts, roomscore) {
    var valueMap = new Map();
    var result = 0;
    var scoreSolo = scoreMap.get("scoreSolo");
    var scoreSolo2 = scoreMap.get("scoreSolo2");
    var scoreSolo3 = scoreMap.get("scoreSolo3");
    var scoreAuto = scoreMap.get("scoreAuto");
    var scoreAuto2 = scoreMap.get("scoreAuto2");
    var scoreAutoSolo2 = scoreMap.get("scoreAutoSolo2");
    var scoreAutoSolo3 = scoreMap.get("scoreAutoSolo3");
    var score = scoreMap.get("score");
    var score2 = scoreMap.get("score2");
    var comboBonus = 0;
    if (isComboBonus()) {
        comboBonus = parseInt(document.getElementById("combobonus").value);
    }
    var flatEpBonus = parseInt(document.getElementById("flatepbonus").value);

    switch(type) {
        case "poker":
            result = (volts * Math.floor(param * Math.floor(bonus * (50 + Math.floor(scoreAuto / 4000))))) + flatEpBonus;
            valueMap.set("Multi Live EP - Auto", result);

            valueMap.set("Multi Live Score - Auto (Estimated)", scoreAuto);

            result = volts * Math.floor(bonus * (30 + Math.floor(score / 10000)));
            valueMap.set("Bet Coins", result);

            result = (volts * Math.floor(param * Math.floor(bonus * (50 + Math.floor(score / 4000) + comboBonus)))) + flatEpBonus;
            valueMap.set("Multi Live EP", result);

            valueMap.set("Multi Live Score (Estimated)", score);

            result = (volts * Math.floor(param * Math.floor(bonus * (50 + Math.floor(scoreSolo / 4000) + comboBonus)))) + flatEpBonus;
            valueMap.set("Free Live EP", result);

            valueMap.set("Free Live Score (Estimated)", scoreSolo);

            break;
        case "slots":
            result = (volts * Math.floor(param * Math.floor(bonus * (50 + Math.floor(scoreAuto / 4000))))) + flatEpBonus;
            valueMap.set("Multi Live EP - Auto", result);

            valueMap.set("Multi Live Score - Auto (Estimated)", scoreAuto);

            result = volts * Math.floor(bonus * (150 + Math.floor(score / 8000)));
            valueMap.set("Slot Medals", result);

            result = (volts * Math.floor(param * Math.floor(bonus * (50 + Math.floor(score / 4000) + comboBonus)))) + flatEpBonus;
            valueMap.set("Multi Live EP", result);

            valueMap.set("Multi Live Score (Estimated)", score);

            result = (volts * Math.floor(param * Math.floor(bonus * (50 + Math.floor(scoreSolo / 4000) + comboBonus)))) + flatEpBonus;
            valueMap.set("Free Live EP", result);

            valueMap.set("Free Live Score (Estimated)", scoreSolo);

            break;
        case "medley":
            result = (Math.floor(param * Math.floor(bonus * (100 + Math.floor(scoreSolo2 / 1000) + comboBonus)))) + flatEpBonus;
            valueMap.set("Task Medley EP (100 tickets)", result);

            valueMap.set("Task Medley Score (Estimated)", scoreSolo2);

            result = volts * (25 + Math.floor(scoreAuto / 200000));
            var result2 = volts * (30 + Math.floor(scoreAuto / 200000));
            valueMap.set("Challenge Tickets - Auto", (result || "-") + "-" + (result2 || "-"));

            var roomscoreAuto = scoreAuto * 4;
            result = (volts * Math.floor(param * Math.floor(bonus * (10 + Math.floor(scoreAuto / 10000) + Math.max(10, Math.floor(roomscoreAuto / 80000)))))) + flatEpBonus;
            valueMap.set("Multi-Medley Live EP - Auto", result);

            valueMap.set("Multi-Medley Live Score - Auto (Estimated)", scoreAuto);

            result = volts * (25 + Math.floor(score / 200000));
            result2 = volts * (30 + Math.floor(score / 200000));
            valueMap.set("Challenge Tickets", (result || "-") + "-" + (result2 || "-"));

            result = (volts * Math.floor(param * Math.floor(bonus * (10 + Math.floor(score / 10000) + Math.max(10, Math.floor(roomscore / 80000)) + comboBonus)))) + flatEpBonus;
            valueMap.set("Multi-Medley Live EP", result);

            result = (volts * Math.floor(param * Math.floor(bonus * (10 + Math.floor(score / 15000) + comboBonus)))) + flatEpBonus;
            valueMap.set("Multi Live EP", result);

            valueMap.set("Multi Live Score (Estimated)", score);

            result = (volts * Math.floor(param * Math.floor(bonus * (10 + Math.floor(scoreSolo / 15000) + comboBonus)))) + flatEpBonus;
            valueMap.set("Free Live EP", result);

            valueMap.set("Free Live Score (Estimated)", scoreSolo);

            break;
        case "bingo":
            result = (volts * Math.floor(param * Math.floor(bonus * (200 + Math.max(10, Math.floor(scoreAutoSolo2 / 8000)))))) + flatEpBonus;
            valueMap.set("Battle Live EP - Auto (First)", result);

            valueMap.set("Battle Live Score - Auto (Estimated)", scoreAutoSolo2);

            result = (volts * Math.floor(param * Math.floor(bonus * (160 + Math.max(10, Math.floor(scoreSolo2 / 8000)) + comboBonus)))) + flatEpBonus;
            valueMap.set("Battle Live EP (Fourth)", result);

            result = (volts * Math.floor(param * Math.floor(bonus * (175 + Math.max(10, Math.floor(scoreSolo2 / 8000)) + comboBonus)))) + flatEpBonus;
            valueMap.set("Battle Live EP (Third)", result);

            result = (volts * Math.floor(param * Math.floor(bonus * (185 + Math.max(10, Math.floor(scoreSolo2 / 8000)) + comboBonus)))) + flatEpBonus;
            valueMap.set("Battle Live EP (Second)", result);

            result = (volts * Math.floor(param * Math.floor(bonus * (200 + Math.max(10, Math.floor(scoreSolo2 / 8000)) + comboBonus)))) + flatEpBonus;
            valueMap.set("Battle Live EP (First)", result);

            valueMap.set("Battle Live Score (Estimated)", scoreSolo2);

            result = (volts * Math.floor(param * Math.floor(bonus * (Math.max(10, Math.floor(score / 8000)) + comboBonus)))) + flatEpBonus;
            valueMap.set("Multi Live EP", result);

            valueMap.set("Multi Live Score (Estimated)", score);

            result = (volts * Math.floor(param * Math.floor(bonus * (Math.max(10, Math.floor(scoreSolo / 8000)) + comboBonus)))) + flatEpBonus;
            valueMap.set("Free Live EP", result);

            valueMap.set("Free Live Score (Estimated)", scoreSolo);

            break;
        case "raid":
            var eventId = document.getElementById("eventid").innerHTML;
            if (eventId == 109) {
                result = volts * Math.floor(bonus * (50 + Math.floor(scoreAuto2 / 10000)));
                valueMap.set("Multi Live EP - Auto", result);
                valueMap.set("Multi Live Score - Auto (Estimated)", scoreAuto);

                result = volts * Math.floor(bonus * (50 + Math.floor(score2 / 10000)));
                valueMap.set("Multi Live EP", result);
                valueMap.set("Multi Live Score (Estimated)", score);

                result = volts * Math.floor(bonus * (50 + Math.floor(scoreSolo2 / 10000)));
                valueMap.set("Free Live EP", result);
                valueMap.set("Free Live Score (Estimated)", scoreSolo);
            } else {
                result = (7 * (300 + Math.floor(scoreAutoSolo3 / 2000))) + flatEpBonus;
                valueMap.set("Special Solo Live EP - Auto", result);
    
                valueMap.set("Special Solo Live Score - Auto (Estimated)", scoreAutoSolo3);
    
                result = (7 * (300 + Math.floor(scoreSolo3 / 2000) + comboBonus)) + flatEpBonus;
                valueMap.set("Special Solo Live EP", result);
    
                valueMap.set("Special Solo Live Score (Estimated)", scoreSolo3);
    
                result = (volts * (100 + Math.floor(scoreAuto2 / 4000))) + flatEpBonus;
                valueMap.set("(Raid) Multi Live EP - Auto", result);
    
                valueMap.set("(Raid) Multi Live Score - Auto (Estimated)", scoreAuto2);
    
                result = (volts * (100 + Math.floor(score2 / 4000) + comboBonus)) + flatEpBonus;
                valueMap.set("(Raid) Multi Live EP", result);
    
                valueMap.set("(Raid) Multi Live Score (Estimated)", score2);
    
                result = (volts * (100 + Math.floor(scoreSolo2 / 4000) + comboBonus)) + flatEpBonus;
                valueMap.set("(Raid) Free Live EP", result);
    
                valueMap.set("(Raid) Free Live Score (Estimated)", scoreSolo2);
            }


            // result = volts * Math.floor(bonus * (50 + Math.floor(scoreAuto / 10000) + param));
            // valueMap.set("D4FES - Multi Live EP - Auto", result);

            // valueMap.set("D4FES - Multi Live Score - Auto (Estimated)", scoreAuto);

            // result = volts * Math.floor(bonus * (50 + Math.floor(score / 10000) + param));
            // valueMap.set("D4FES - Multi Live EP", result);

            // valueMap.set("D4FES - Multi Live Score (Estimated)", score);

            // result = volts * Math.floor(bonus * (50 + Math.floor(scoreSolo / 10000) + param));
            // valueMap.set("D4FES - Free Live EP", result);

            // valueMap.set("D4FES - Free Live Score (Estimated)", scoreSolo);

            break;
    }
    
    return valueMap;
}

function calculateEpScore(type, score, bonus, param, volts, roomscore) {
        var valueMap = new Map();
        var result = 0;
        var comboBonus = 0;
        if (isComboBonus()) {
            comboBonus = parseInt(document.getElementById("combobonus2").value);
        }
        var flatEpBonus = parseInt(document.getElementById("flatepbonus2").value);

        switch(type) {
            case "poker":
                result = volts * Math.floor(bonus * (30 + Math.floor(score / 10000)));
                valueMap.set("Bet Coins", result);

                result = (volts * Math.floor(param * Math.floor(bonus * (50 + Math.floor(score / 4000) + comboBonus)))) + flatEpBonus;
                valueMap.set("Free Live/Multi Live EP", result);

                break;
            case "slots":
                result = volts * Math.floor(bonus * (150 + Math.floor(score / 8000)));
                valueMap.set("Slot Medals", result);

                result = (volts * Math.floor(param * Math.floor(bonus * (50 + Math.floor(score / 4000) + comboBonus)))) + flatEpBonus;
                valueMap.set("Free Live/Multi Live EP", result);

                break;
            case "medley":
                result = (Math.floor(param * Math.floor(bonus * (100 + Math.floor(score / 1000) + comboBonus)))) + flatEpBonus;
                valueMap.set("Task Medley EP (100 tickets)", result);

                result = volts * (25 + Math.floor(score / 200000));
                var result2 = volts * (30 + Math.floor(score / 200000));
                valueMap.set("Challenge Tickets", (result || "-") + "-" + (result2 || "-"));

                result = (volts * Math.floor(param * Math.floor(bonus * (10 + Math.floor(score / 10000) + Math.max(10, Math.floor(roomscore / 80000)) + comboBonus)))) + flatEpBonus;
                valueMap.set("Multi-Medley Live EP", result);

                result = (volts * Math.floor(param * Math.floor(bonus * (10 + Math.floor(score / 15000) + comboBonus)))) + flatEpBonus;
                valueMap.set("Free Live/Multi Live EP", result);

                break;
            case "bingo":
                result = (volts * Math.floor(param * Math.floor(bonus * (160 + Math.max(10, Math.floor(score / 8000)) + comboBonus)))) + flatEpBonus;
                valueMap.set("Battle Live EP (Fourth)", result);

                result = (volts * Math.floor(param * Math.floor(bonus * (175 + Math.max(10, Math.floor(score / 8000)) + comboBonus)))) + flatEpBonus;
                valueMap.set("Battle Live EP (Third)", result);
    
                result = (volts * Math.floor(param * Math.floor(bonus * (185 + Math.max(10, Math.floor(score / 8000)) + comboBonus)))) + flatEpBonus;
                valueMap.set("Battle Live EP (Second)", result);

                result = (volts * Math.floor(param * Math.floor(bonus * (200 + Math.max(10, Math.floor(score / 8000)) + comboBonus)))) + flatEpBonus;
                valueMap.set("Battle Live EP (First)", result);

                result = (volts * Math.floor(param * Math.floor(bonus * (Math.max(10, Math.floor(score / 8000)) + comboBonus)))) + flatEpBonus;
                valueMap.set("Free Live/Multi Live EP", result);

                break;
            case "raid":
                var eventId = document.getElementById("eventid").innerHTML;
                if (eventId == 109) {
                    // Quints re-run
                    result = volts * Math.floor(bonus * (50 + Math.floor(score / 10000)));
                    valueMap.set("(Raid) Free Live/Multi Live EP", result);
                    // result = volts * Math.floor(bonus * (50 + Math.floor(score / 10000) + param));
                    // valueMap.set("Free Live/Multi Live EP (D4FES)", result);
                } else {
                    result = (7 * (300 + Math.floor(score / 2000) + comboBonus)) + flatEpBonus;
                    valueMap.set("Special Solo Live EP", result);
    
                    result = (volts * (100 + Math.floor(score / 4000) + comboBonus)) + flatEpBonus;
                    valueMap.set("(Raid) Free Live/Multi Live EP", result);
                }
                break;
        }
        
        return valueMap;
}

/*
    Scores for the "Calculate EP by Power" tab. Every event type except Medley
    scores the chosen song's chart with chartScorer.js (a port of miyu-bot /
    d4dj-utils' score calculator); Medley always uses the Direct Drive x4
    medley chart. Charts come from songCharts.js.
*/
function calculateScore(type) {
    var medleyChart = songCharts.find(function(c) { return c.medley; });

    var power = parseInt(document.getElementById("powerin").value) || 0;
    var power2 = parseInt(document.getElementById("powerin2").value) || power;
    var power3 = parseInt(document.getElementById("powerin3").value) || power;

    var chart = type === "medley" ? medleyChart
        : (getSongChart(document.getElementById("songsel").value) || songCharts[0]);

    // Skills: "60,55,50,45", optionally with Perfect bonuses ("45+25") and durations
    // ("60x10"); see parseSkillList. The highest skill also plays 5th.
    var skillDurationUp = parseFloat(document.getElementById("pass_skilldur").value) || 0;
    var skillValues = parseSkillList(document.getElementById("skillin").value);
    var total = function(s) { return s.scoreUp + s.perfectUp; };
    var highest = skillValues.reduce(function(a, b) { return total(b) > total(a) ? b : a; }, skillValues[0]);
    skillValues = skillValues.concat([highest]);
    // Perfect Score Up's extra part only applies to PERFECT notes (not in auto)
    var skills = skillValues.map(function(s) { return { scoreUpRate: s.scoreUp, perfectScoreUpRate: s.perfectUp }; });
    var durations = skillValues.map(function(s) { return s.duration * (1 + skillDurationUp / 100); });
    var data = getCachedScoringData(chart, durations);

    // Passives, as percentages -> fractions
    var pct = function(id) { return (parseFloat(document.getElementById(id).value) || 0) / 100; };
    var common = {
        skills: skills,
        feverScoreUp: pct("pass_gt"),
        // miyu-bot: Life Boost + Score Up + Tap Healing - Life Protect
        passiveScoreUp: pct("pass_life") + pct("pass_scoreup") + pct("pass_tapheal") - pct("pass_lifeprotect"),
        autoScoreUp: pct("pass_auto"),
        manualScoreUp: pct("pass_manual"),
        comboScoreUp: pct("pass_combo"),
        longComboScoreUp: pct("pass_longcombo"),
    };
    var run = function(p, fever, auto) {
        return scoreChart(data, Object.assign({}, common, { power: p, enableFever: fever, autoplay: auto }));
    };

    var scoreMap = new Map();
    scoreMap.set("song", chart.name);
    scoreMap.set("scoreSolo", run(power, false, false));      // Free Live
    scoreMap.set("scoreSolo2", run(power2, false, false));    // Bingo/Task Medley
    scoreMap.set("scoreSolo3", run(power3, false, false));    // Super dengeki live
    scoreMap.set("scoreAutoSolo", run(power, false, true));
    scoreMap.set("scoreAutoSolo2", run(power2, false, true));
    scoreMap.set("scoreAutoSolo3", run(power3, false, true));
    scoreMap.set("score", run(power, true, false));           // Multi w/ GT
    scoreMap.set("score2", run(power2, true, false));         // Multi with event power w/ GT (raids)
    scoreMap.set("scoreAuto", run(power, true, true));
    scoreMap.set("scoreAuto2", run(power2, true, true));
    return scoreMap;
}

// Parse a skills list into [{scoreUp, perfectUp, duration}], padded to 4 skills
// with the last one (like miyu-bot's parse_skills). Each skill is a score up %,
// optionally "+<perfect bonus %>" (Perfect Score Up) and "x<seconds>":
// "65", "45+25", "60x10", "45+25x10". Without a duration, 80% skills last 6.75s
// and others 9s.
function parseSkillList(text) {
    var skills = [];
    String(text).split(/\s*,\s*|\s+/).forEach(function(part) {
        if (!part) return;
        var bits = part.toLowerCase().split("x");
        var values = bits[0].split("+");
        var scoreUp = parseFloat(values[0]);
        if (isNaN(scoreUp)) return;
        var perfectUp = parseFloat(values[1]) || 0;
        var duration = parseFloat(bits[1]);
        if (isNaN(duration)) duration = defaultSkillDuration(scoreUp, perfectUp);
        skills.push({ scoreUp: scoreUp, perfectUp: perfectUp, duration: duration });
    });
    if (!skills.length) skills.push({ scoreUp: 50, perfectUp: 0, duration: 9 });
    skills = skills.slice(0, 4);
    while (skills.length < 4) skills.push(skills[skills.length - 1]);
    return skills;
}

function defaultSkillDuration(scoreUp, perfectUp) {
    return (scoreUp == 80 && !perfectUp) ? 6.75 : 9;
}

// The reverse of parseSkillList for one skill: "65", "45+25", "60x10"
function formatSkill(skill) {
    var text = String(skill.scoreUp) + (skill.perfectUp ? "+" + skill.perfectUp : "");
    if (skill.duration != defaultSkillDuration(skill.scoreUp, skill.perfectUp)) {
        text += "x" + skill.duration;
    }
    return text;
}

function importTeam() {
    var power = parseInt(document.getElementById("power_totalwo").innerHTML);
    var power_event = parseInt(document.getElementById("power_total").innerHTML);

    // Get power for super dengeki
    var power_event_dengeki = power;
    for (let i = 1; i <= 4; i++) {
        power_event_dengeki += parseInt(document.getElementById("m" + i + "_eventbonus2").innerHTML);
    }

    var eventid = parseInt(document.getElementById("eventid").innerHTML);
    var eventtype = document.getElementById("eventtype").innerHTML.toLowerCase();
    var baseMemberBonus = 0;
    if (eventtype === "raid") {
        baseMemberBonus = 250;
    } else {
        baseMemberBonus = 500;
    }

    displayEventBonus(eventtype);

    var paramtype = document.getElementById("eventparamval").innerHTML;
    if (paramtype === "None") {
        paramtype = "heart";
    }
    var param = document.getElementById("paramtotal_" + paramtype.toLowerCase() + "ep").innerHTML.slice(0, -1);

    var teamSkills = [];
    var bonus = 0;
    var flatEpBonus = 0;
    // Get team skills and bonus
    for (let i = 1; i <= 4; i++) {
        // Type, value(s) and duration from the Team tab (Style/Unit Up already totalled)
        if (document.getElementById("m" + i + "_id").innerHTML !== "") {
            teamSkills.push(getSlotSkill("m" + i));
        }

        var cardEventId = parseInt(document.getElementById("m" + i + "_eventId").innerHTML);
        if (eventid == cardEventId) {
            var et = parseInt(document.getElementById("m" + i + "_et").value);
            var rarity = parseInt(document.getElementById("m" + i + "_rarity").innerHTML);

            if (eventtype === "raid") {
                flatEpBonus = flatEpBonus + baseMemberBonus + (50 * et);
                if (et == 4) {
                    flatEpBonus += 50;
                }
            } else {
                flatEpBonus = flatEpBonus + baseMemberBonus + (500 * et);
                if (rarity == 4) {
                    flatEpBonus += 2000;
                    if (et == 4) {
                        flatEpBonus += 500;
                    }
                }                
            }
        }

        // If the card is Navigation, need to calculate how much actual skill it is
        // TODO: For now, ignore all skill conditionals and treat them as is
        // var cardname = document.getElementById("m" + i + "_charfull").innerHTML;
        // if (cardname.includes("Navigation")) {
        //     var currUnit = document.getElementById("m" + i + "_unit").innerHTML;
        //     var counter = 0;
        //     for (let j = 1; j <= 4; j++) {
        //         if (i == j) {
        //             continue;
        //         } else {
        //             var otherUnit = document.getElementById("m" + j + "_unit").innerHTML;
        //             if (otherUnit === currUnit) {
        //                 counter++;
        //             }
        //         }
        //     }
        //     if (counter == 1) {
        //         skill = "55";
        //     } else if (counter == 2) {
        //         skill = "60";
        //     } else if (counter == 3) {
        //         skill = "65";
        //     }
        // }

        bonus += parseFloat(document.getElementById("m" + i + "_eventperc").innerHTML);
        bonus = parseFloat(bonus.toFixed(2));
    }
    var skillTotal = function(s) { return s.scoreUp + s.perfectUp; };
    teamSkills.sort(function(a, b) { return skillTotal(a) - skillTotal(b); });
    var highestSkill = teamSkills.length ? teamSkills[teamSkills.length - 1] : null;

    document.getElementById("flatepbonus").value = flatEpBonus;

    if (power != 0) {
        document.getElementById("powerin").value = power;
    } else {
        document.getElementById("powerin").value = 250000;
    }

    if (power_event != 0) {
        document.getElementById("powerin2").value = power_event;
    } else {
        document.getElementById("powerin2").value = 300000;
    }

    if (power_event_dengeki != 0) {
        document.getElementById("powerin3").value = power_event_dengeki;
    } else {
        document.getElementById("powerin3").value = 400000;
    }

    // Don't import param when raid type
    if (eventtype === "raid") {
        document.getElementById("paramselout").value = 0;
    } else {
        document.getElementById("paramselout").value = param;
    }

    if (isNaN(bonus)) {
        bonus = 0;
    }
    document.getElementById("teambonus").value = (bonus * 1000) / 10;
    
    if (teamSkills.length) {
        if (eventtype === "poker" || eventtype === "slots" || eventtype === "raid") {
            var best = formatSkill(highestSkill);
            document.getElementById("skillin").value = [best, best, best, best].join(",");
        } else {
            document.getElementById("skillin").value = teamSkills.map(formatSkill).join(",");
        }
    } else {
        document.getElementById("skillin").value = "50,50,50,50";
    }

    $("select[name=eventsel]").val(eventtype);
    $('.selectpicker#eventsel').selectpicker('refresh');

    // Import passives
    var groovyBonus = 0;
    var lifeBoost = 0;
    var scoreUp = 0;
    var autoBoost = 0;
    var manualBoost = 0;
    var skillDuration = 0;
    var tapHealing = 0;
    var lifeProtect = 0;
    var comboBoost = 0;
    var longComboBoost = 0;
    const cardNames = new Set();

    // Get names of all 8 cards
    for (let x of ["m", "s"]) {
        for (let i = 1; i <= 4; i++) {
            var char = document.getElementById(x + i + "_char").innerHTML;
            cardNames.add(char);
        }
    }

    for (let i = 1; i <= 4; i++) {
        var pskillString = document.getElementById("m" + i + "_pskill").innerHTML;
        var pskillLower = pskillString.toLowerCase();
        if (pskillLower.startsWith("tap heal")) {
            // Fixed score bonus ("Tap Heal 2.5%" / "Tap Healing 2.5%")
            tapHealing = Math.max(tapHealing, getPassiveValue(pskillString, "Tap Heal", 0));
            continue;
        } else if (pskillLower.startsWith("life protect")) {
            // A score penalty, smaller at higher Extra Training ("Life Protect 10-1%")
            var et = document.getElementById("m" + i + "_et").value;
            lifeProtect = Math.max(lifeProtect, getPassiveValue(pskillString, "Life Protect", et));
            continue;
        } else if (pskillLower.startsWith("combo boost")) {
            var et = document.getElementById("m" + i + "_et").value;
            var comboTemp = getPassiveValue(pskillString, "Combo Boost", et);
            if (comboTemp > comboBoost) {
                comboBoost = comboTemp;
                // Extra bonus from 500 combo: 2% on 4-star cards, 1% on 3-star; doesn't change with Extra Training
                var rarity = parseInt(document.getElementById("m" + i + "_rarity").innerHTML);
                longComboBoost = rarity >= 4 ? 2 : 1;
            }
            continue;
        }
        if (pskillString.startsWith("Life Boost")) {
            var et = document.getElementById("m" + i + "_et").value;
            var lifeBoostTemp = getPassiveValue(pskillString, "Life Boost", et);
            if (lifeBoostTemp > lifeBoost) {
                lifeBoost = lifeBoostTemp;
            }
        } else if (pskillString.startsWith("Auto Boost")) {
            var et = document.getElementById("m" + i + "_et").value;
            var autoBoostTemp = getPassiveValue(pskillString, "Auto Boost", et);
            if (autoBoostTemp > autoBoost) {
                autoBoost = autoBoostTemp;
            }
        } else if (pskillString.startsWith("Manual Up")) {
            var et = document.getElementById("m" + i + "_et").value;
            var manualBoostTemp = getPassiveValue(pskillString, "Manual Up", et);
            if (manualBoostTemp > manualBoost) {
                manualBoost = manualBoostTemp;
            }
        } else if (pskillString.startsWith("Groovy Bonus")) {
            var et = document.getElementById("m" + i + "_et").value;
            var groovyBonusTemp = getPassiveValue(pskillString, "Groovy Bonus", et);
            if (groovyBonusTemp > groovyBonus) {
                groovyBonus = groovyBonusTemp;
            }
        } else if (pskillString.startsWith("Score Up")) {
            var et = document.getElementById("m" + i + "_et").value;
            var char = document.getElementById("m" + i + "_char").innerHTML;
            var bonus = 0;
            const partnerName = partners[char];

            if (partnerName && cardNames.has(partnerName)) {
                bonus += 1.5;
            }
            var scoreUpTemp = getPassiveValue(pskillString, "Score Up", et) + bonus;
            if (scoreUpTemp > scoreUp) {
                scoreUp = scoreUpTemp;
            }
        } else if (pskillString.startsWith("Skill Duration")) {
            var et = document.getElementById("m" + i + "_et").value;
            var char = document.getElementById("m" + i + "_char").innerHTML;
            var bonus = 0;
            const partnerName = partners[char];

            if (partnerName && cardNames.has(partnerName)) {
                bonus += 15;
            }
            var skillDurTemp = getPassiveValue(pskillString, "Skill Duration", et) + bonus;
            if (skillDurTemp > skillDuration) {
                skillDuration = skillDurTemp;
            }
        }
    }

    // Check for support passive CoA
    for (let i = 1; i <= 4; i++) {
        var pskillStringSupp = document.getElementById("s" + i + "_pskill").innerHTML;
        if (pskillStringSupp.startsWith("Score Up")){
            var et = document.getElementById("s" + i + "_et").value;
            var char = document.getElementById("s" + i + "_char").innerHTML;
            var bonus = 0;
            const partnerName = partners[char];

            if (partnerName && cardNames.has(partnerName)) {
                bonus += 1.5;
            }
            var scoreUpTemp = getPassiveValue(pskillStringSupp, "Score Up", et) + bonus;
            if (scoreUpTemp > scoreUp) {
                scoreUp = scoreUpTemp;
            }
        } else if (pskillStringSupp.startsWith("Skill Duration")) {
            var et = document.getElementById("s" + i + "_et").value;
            var char = document.getElementById("s" + i + "_char").innerHTML;
            var bonus = 0;
            const partnerName = partners[char];

            if (partnerName && cardNames.has(partnerName)) {
                bonus += 15;
            }
            var skillDurTemp = getPassiveValue(pskillStringSupp, "Skill Duration", et) + bonus;
            if (skillDurTemp > skillDuration) {
                skillDuration = skillDurTemp;
            }
        }
    }

    document.getElementById("pass_gt").value = groovyBonus;
    document.getElementById("pass_life").value = lifeBoost;
    document.getElementById("pass_scoreup").value = scoreUp;
    document.getElementById("pass_skilldur").value = skillDuration;
    document.getElementById("pass_auto").value = autoBoost;
    document.getElementById("pass_manual").value = manualBoost;
    document.getElementById("pass_tapheal").value = tapHealing;
    document.getElementById("pass_lifeprotect").value = lifeProtect;
    document.getElementById("pass_combo").value = comboBoost;
    document.getElementById("pass_longcombo").value = longComboBoost;
}

// Passive value at this Extra Training level: card text like "Life Boost 2.5-8.5%"
// goes from the first number at +0 to the second at +4. A single value
// ("Tap Healing 2.5%") doesn't change with Extra Training.
function getPassiveValue(pString, type,  et) {
    var numbers = pString.substring(type.length).match(/\d+(\.\d+)?/g) || [];
    if (numbers.length === 0) return 0;
    var min = parseFloat(numbers[0]);
    if (numbers.length === 1) return min;
    var interval = (parseFloat(numbers[1]) - min) * 100 / 400;
    return parseFloat((min + (interval * et)).toFixed(4));
}

function importTeam2() {
    var eventtype = document.getElementById("eventtype").innerHTML.toLowerCase();
    var eventid = parseInt(document.getElementById("eventid").innerHTML);
    var baseMemberBonus = 0;
    if (eventtype === "raid") {
        baseMemberBonus = 250;
    } else {
        baseMemberBonus = 500;
    }
    var paramtype = document.getElementById("eventparamval").innerHTML;
    if (paramtype === "None") {
        paramtype = "heart";
    }
    var param = document.getElementById("paramtotal_" + paramtype.toLowerCase() + "ep").innerHTML.slice(0, -1);

    var bonus = 0;
    var flatEpBonus = 0;
    for (let i = 1; i <= 4; i++) {
        bonus += parseFloat(document.getElementById("m" + i + "_eventperc").innerHTML);
        bonus = parseFloat(bonus.toFixed(2));

        var cardEventId = parseInt(document.getElementById("m" + i + "_eventId").innerHTML);
        if (eventid == cardEventId) {
            var et = parseInt(document.getElementById("m" + i + "_et").value);
            var rarity = parseInt(document.getElementById("m" + i + "_rarity").innerHTML);

            if (eventtype === "raid") {
                flatEpBonus = flatEpBonus + baseMemberBonus + (50 * et);
                if (et == 4) {
                    flatEpBonus += 50;
                }
            } else {
                flatEpBonus = flatEpBonus + baseMemberBonus + (500 * et);
                if (rarity == 4) {
                    flatEpBonus += 2000;
                    if (et == 4) {
                        flatEpBonus += 500;
                    }
                }                
            }
        }
        document.getElementById("flatepbonus2").value = flatEpBonus;
    }

    if (eventtype === "raid") {
        document.getElementById("paramselout2").value = 0;    
    } else {
        document.getElementById("paramselout2").value = param;
    }

    if (isNaN(bonus)) {
        bonus = 0;
    }
    document.getElementById("teambonus2").value = (bonus * 1000) / 10;

    $("select[name=eventsel2]").val(eventtype);
    $('.selectpicker#eventsel2').selectpicker('refresh');
}

function insertRow(tableObj, cell1Text, cell2Text) {
    var row = tableObj.insertRow(0);
    var cell1 = row.insertCell(0);
    var cell2 = row.insertCell(1);
    cell2.className = "text-end fw-bold";
    cell1.innerHTML = cell1Text;
    cell2.innerHTML = cell2Text;
}

// Display extra selector if event type is Raid or Medley
function displayEventBonus(eventType) {
    // Scoring tab: Medley always uses Direct Drive x4, other events pick a song
    var songRow = document.getElementById("songRow");
    if (songRow) {
        songRow.style.display = eventType === "medley" ? "none" : "";
        document.getElementById("medleySongRow").style.display = eventType === "medley" ? "" : "none";
    }
    if (eventType === "raid") {
        showRaidElements();
        hideMedleyElements();
    } else if (eventType === "medley") {
        showMedleyUIElements();
        hideRaidElements();
    } else {
        hideMedleyElements();
        hideRaidElements();
    }
}