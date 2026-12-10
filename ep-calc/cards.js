var refreshSelect1;
var refreshSelect3;
var refreshParamSelect2;
var refreshGrowthSelect;

// ---- Team skills ----
// Each team slot's skill has a type:
//   score   - Score Up: a flat bonus (e.g. 65%)
//   perfect - Perfect Score Up: a flat bonus plus an extra bonus on PERFECT notes
//             (e.g. 45%+25%); only the flat part applies in auto
//   style   - Style Up: base (40% or 45%) + 5% per main team member with the same
//             style (counting the owner), +10% more when all 4 match (max 70%/75%)
//   unit    - Unit Up: as Style Up, matching unit instead
// and lasts 9s (default) or 10s; 80% skills always last 6.75s.
// The value in <slot>_skill is the flat/base part. Cards default to Score Up.
var SKILL_TYPES = [
    { value: "score", label: "Score Up" },
    { value: "perfect", label: "Perfect" },
    { value: "style", label: "Style Up" },
    { value: "unit", label: "Unit Up" },
];

// Turn the Team tab's "Skill" cells into type / value / duration editors.
function createSkillEditors() {
    for (let x of ["m", "s"]) {
        for (let i = 1; i <= 4; i++) {
            var sel = x + i;
            var input = document.getElementById(sel + "_skill");
            var cell = input.parentElement;
            cell.classList.add("skillCell");
            input.classList.add("form-control-sm");
            input.setAttribute("aria-label", "Skill %");

            var type = document.createElement("select");
            type.id = sel + "_skillType";
            type.className = "form-select form-select-sm skillType";
            type.setAttribute("aria-label", "Skill type");
            SKILL_TYPES.forEach(function(t) { type.add(new Option(t.label, t.value)); });

            var values = document.createElement("div");
            values.className = "skillValues";
            var plus = document.createElement("span");
            plus.className = "skillPlus";
            plus.textContent = "+";
            var perfect = document.createElement("input");
            perfect.id = sel + "_skillPerfect";
            perfect.type = "number";
            perfect.className = "form-control form-control-sm";
            perfect.setAttribute("aria-label", "Perfect bonus %");
            perfect.title = "Extra % on PERFECT notes";

            var summary = document.createElement("div");
            summary.id = sel + "_skillSummary";
            summary.className = "skillSummary";

            var dur = document.createElement("select");
            dur.id = sel + "_skillDur";
            dur.className = "form-select form-select-sm skillDur";
            dur.setAttribute("aria-label", "Skill duration");
            dur.add(new Option("9s", "9"));
            dur.add(new Option("10s", "10"));
            dur.add(new Option("6.75s", "6.75"));

            cell.insertBefore(type, input);
            values.appendChild(input);
            values.appendChild(plus);
            values.appendChild(perfect);
            cell.insertBefore(values, type.nextSibling);
            cell.appendChild(summary);
            cell.appendChild(dur);

            [type, input, perfect, dur].forEach(function(el) {
                el.addEventListener("input", refreshSkillDisplays);
                el.addEventListener("change", refreshSkillDisplays);
            });
        }
    }
}

// Main team members (slots m1-m4) whose style/unit matches this slot's card.
function countSkillMatches(selection, field) {
    var value = document.getElementById(selection + "_" + field).innerHTML;
    if (!value) return 0;
    var count = 0;
    for (let i = 1; i <= 4; i++) {
        if (document.getElementById("m" + i + "_id").innerHTML !== "" &&
            document.getElementById("m" + i + "_" + field).innerHTML === value) {
            count++;
        }
    }
    // A support card's skill owner isn't on the main team; count it anyway
    if (selection.charAt(0) === "s") count++;
    return Math.min(count, 4);
}

// The slot's skill as the scorer uses it: {type, scoreUp, perfectUp, duration, matches}
function getSlotSkill(selection) {
    var type = document.getElementById(selection + "_skillType").value;
    var base = parseFloat(document.getElementById(selection + "_skill").value) || 0;
    var skill = { type: type, base: base, scoreUp: base, perfectUp: 0, matches: 0 };
    if (type === "perfect") {
        skill.perfectUp = parseFloat(document.getElementById(selection + "_skillPerfect").value) || 0;
    } else if (type === "style" || type === "unit") {
        skill.matches = countSkillMatches(selection, type === "style" ? "type" : "unit");
        skill.scoreUp = base + 5 * skill.matches + (skill.matches === 4 ? 10 : 0);
    }
    skill.duration = (type === "score" && base === 80) ? 6.75
        : parseFloat(document.getElementById(selection + "_skillDur").value) || 9;
    return skill;
}

// Show the right inputs and the effective value for every slot's skill.
function refreshSkillDisplays() {
    for (let x of ["m", "s"]) {
        for (let i = 1; i <= 4; i++) {
            var sel = x + i;
            if (!document.getElementById(sel + "_skillType")) return;
            var filled = document.getElementById(sel + "_id").innerHTML !== "";
            var skill = getSlotSkill(sel);
            var cell = document.getElementById(sel + "_skill").closest(".skillCell");
            cell.dataset.skillType = skill.type;

            var summary = "";
            if (filled && skill.type === "perfect") {
                summary = (skill.scoreUp + skill.perfectUp) + "% on PERFECT";
            } else if (filled && (skill.type === "style" || skill.type === "unit")) {
                summary = "= " + skill.scoreUp + "% (" + skill.matches + " match" + (skill.matches === 1 ? "" : "es") + ")";
            }
            document.getElementById(sel + "_skillSummary").textContent = summary;

            // 80% Score Up skills always last 6.75s
            var dur = document.getElementById(sel + "_skillDur");
            var fixed = skill.type === "score" && skill.base === 80;
            dur.disabled = fixed;
            dur.querySelector('option[value="6.75"]').hidden = !fixed;
            if (fixed) {
                dur.value = "6.75";
            } else if (dur.value === "6.75") {
                dur.value = "9";
            }
        }
    }
}

// Set a slot's skill editor from saved settings (or defaults).
function setSlotSkill(selection, base, type, perfect, duration) {
    document.getElementById(selection + "_skill").value = base;
    document.getElementById(selection + "_skillType").value = type || "score";
    document.getElementById(selection + "_skillPerfect").value = perfect || "";
    document.getElementById(selection + "_skillDur").value = String(duration || 9);
}

// Dropdown search: every typed word has to appear somewhere, in any order,
// so "rinku rev" finds "Rinku - Reverie Trickster". bootstrap-select passes
// the option text (and its data-tokens) and the search, both upper-cased.
function matchAllWords(text, search) {
    return search.split(/\s+/).every(function(word) {
        return text.indexOf(word) >= 0;
    });
}

$(document).ready(function() {
    createSkillEditors();
    refreshSkillDisplays();

    // bootstrap-select asks each dropdown for its search style when you type;
    // answer for all of them, including ones set up before this runs
    $.fn.selectpicker.Constructor.prototype._searchStyle = function() { return matchAllWords; };

    $.refreshSelect1 = function() {
        $('.selectpicker#cards').selectpicker('refresh');
    };

    $.refreshSelect3 = function(id) {
        $('.selectpicker#' + id + '_et').selectpicker('refresh');
    };

    $.refreshParamSelect2 = function() {
        $('.selectpicker.paramselect').selectpicker('refresh');
    };

    $.refreshGrowthSelects = function() {
        $('.selectpicker#growthEt').selectpicker('refresh');
        $('.selectpicker.growthparamchar').selectpicker('refresh');
    };
});

// ---- Parameter upgrades: one character dropdown and three number boxes ----
// Values live in localParam (storage.js) under "param_<character>_<1|2|3>"
// (1 = Heart, 2 = Technical, 3 = Physical), the same keys saved data already uses.
var PARAM_MAX = 16;

function getParam(char, i) {
    var value = parseFloat(localParam.get("param_" + char.toLowerCase() + "_" + i));
    return isNaN(value) ? 0 : value;
}

function createParamEditor() {
    var select = document.getElementById("paramCharSelect");
    for (let x of characters) {
        var option = document.createElement("option");
        option.value = x.toLowerCase();
        option.text = x;
        option.setAttribute("data-content", "<img src='../icons/icon_" + x.toLowerCase() + ".png' width='24' height='24' alt=''> " + x);
        select.appendChild(option);
    }

    document.querySelectorAll(".paramInput").forEach(function(input) {
        input.addEventListener("input", function() { onParamInput(input, false); });
        input.addEventListener("change", function() { onParamInput(input, true); });
    });
}

// Read a box's value: a number from 0 to PARAM_MAX in steps of 0.1, or null if it isn't one.
function parseParamInput(input) {
    var text = input.value.trim();
    if (text === "") return 0;
    var value = Number(text);
    if (!isFinite(value) || value < 0 || value > PARAM_MAX) return null;
    if (Math.abs(value * 10 - Math.round(value * 10)) > 1e-9) return null;
    return Math.round(value * 10) / 10;
}

function onParamInput(input, finished) {
    var char = document.getElementById("paramCharSelect").value;
    var value = parseParamInput(input);
    input.classList.toggle("is-invalid", value === null);
    var anyInvalid = document.querySelectorAll(".paramInput.is-invalid").length > 0;
    document.getElementById("paramInputError").style.visibility = anyInvalid ? "visible" : "hidden";
    if (value === null || !char) return;

    localParam.set("param_" + char + "_" + input.dataset.param, value);
    if (finished && input.value.trim() === "") input.value = 0;

    calcModPower();
    calcClubPower();
    calcEventPower();
    calcDisplayPower();
    calcDisplayParams();
}

// Show the selected character's saved values in the three boxes.
function refreshParamEditor() {
    var char = document.getElementById("paramCharSelect").value;
    document.querySelectorAll(".paramInput").forEach(function(input) {
        input.value = char ? getParam(char, input.dataset.param) : 0;
        input.classList.remove("is-invalid");
    });
    document.getElementById("paramInputError").style.visibility = "hidden";
}

// Pick a character in the editor (used by the Growth Upgrade tab after it sets params).
function selectParamChar(char) {
    $("#paramCharSelect").selectpicker("val", char.toLowerCase());
    refreshParamEditor();
}

// Keep the details button's label and arrow in step with the team table
function syncTeamDetailsToggle() {
    var open = $('#mainTeamTable').hasClass('open');
    var button = document.getElementById('teamDetailsToggle');
    button.setAttribute('aria-expanded', open ? 'true' : 'false');
    button.querySelector('span').textContent = open ? 'Hide card details' : 'Show card details';
}

// Long dropdowns (the 1,500+ card list) only draw the rows on screen. When one
// reopens, bootstrap-select can draw the rows around the selected card while
// showing the top of the list, so it looks empty until you scroll. Scroll the
// selected card into the middle of the list and redraw that part.
function showSelectedRow(sp) {
    var data = sp.selectpicker.current.data;
    var inner = sp.$menuInner[0];
    var selected = data.findIndex(function(d) { return d.option && d.option.selected; });
    if (selected >= 0) {
        var row = data[selected];
        var rowTop = row.position - row.height;
        inner.scrollTop = Math.max(0, rowTop - (inner.clientHeight - row.height) / 2);
    }
    sp.noScroll = false; // left set after a search, which would skip the redraw
    sp.$menuInner.trigger("scroll");
}

$(document).on('shown.bs.select', 'select', function() {
    var sp = $(this).data('selectpicker');
    if (!sp || !sp.isVirtual()) return;
    // bootstrap-select adjusts the scroll position itself just after this event
    setTimeout(function() { showSelectedRow(sp); }, 0);
});

$(document).on('changed.bs.select', 'select', function(event) {
    if ($(event.target).is("select#cards")) {
        fillStat($(this).val());
    } else if ($(event.target).is("select#growthCards")) {
        populateStats($(this).val());
    }

    if ($(event.target).is("select#eventselector")) {
        fillEventDisplay();
        $.refreshEventCharSelect();
        calcEventPower();
        calcDisplayPower();
    } else if ($(event.target).is("select.etselect")) {
        calcModPower();
        calcClubPower();
        calcEventPower();
        calcDisplayPower();
        calcDisplayParams();
    } else if ($(event.target).is("select.clubselect")) {
        calcClubPower();
        calcDisplayPower();
        calcDisplayParams();
    } else if ($(event.target).is("select#paramCharSelect")) {
        refreshParamEditor();
    } else if ($(event.target).is("select#eventsel")) {
        displayEventBonus($(this).val());
    } else if ($(event.target).is("select#raidchars")) {
        calcEventPower();
        calcDisplayPower();
        calcDisplayParams();
    } else if ($(event.target).is("select#medleychars")) {
        calcDisplayPower();
        calcDisplayParams();
    } else if ($(event.target).is("select.growthselector")) {
        calcGrowthDisp();
    }
});

jQuery(function($) {
    $('#showFilter').on('click', function() {
        var text=$('#showFilter').text();
        if (text === "Show Filters") {
            $(this).text("Hide Filters");
        } else {
            $(this).text("Show Filters");
        }
    });
    
    $('#clearFilters').on('click', function() {
        refreshFilters();
    });

    $('#addToTeam').on('click', function() {
        var selection = document.getElementById("idToReplace").innerHTML;
        var cardId = $('#cards').val();
        var added = populateTeam(selection, cardId);

        if (added) {
            calcModPower();
            calcClubPower();
            calcEventPower();
            calcDisplayPower();
            calcDisplayParams();
    
            // let text = document.getElementById("fadediv");
            // text.classList.add("fade-in");
            // setTimeout(function () {
            //   text.classList.remove("fade-in");
            // }, 2000);

            $('#teamSelectSection').toggleClass('show');
        }
    });

    $('#refreshall').on('click', function() {
        if (confirm("Are you sure you want to reset your team?")) {
            if ($('#teamSelectSection').hasClass('show')) {
                $('#teamSelectSection').toggleClass('show');
            }
            refreshTeam();

            calcModPower();
            calcClubPower();
            calcEventPower();
            calcDisplayPower();
            calcDisplayParams();
        }
    });

    // "Show card details" button under the team table: shows/hides the extra rows
    $('#teamDetailsToggle').on('click', function() {
        $('#mainTeamTable').toggleClass('open');
        syncTeamDetailsToggle();
    });

    $('.charbutton').on('click', function() {

        // If the team details pane is open, close it
        if ($('#mainTeamTable').hasClass('open')) {
            $('#mainTeamTable').toggleClass('open');
            syncTeamDetailsToggle();
        }

        if (! $('#teamSelectSection').hasClass('show')) {
            $('#teamSelectSection').toggleClass('show');
        }

        var ids = $(this).attr('id').split('_');
        setReplaceCard(ids[0]);
    });

    $('#cancelAdd').on('click', function() {
        $('#teamSelectSection').toggleClass('show');
    });

    $('.numberField').on('input', function() {
        // Get the value of the input field
        const value = $(this).val();

        if (!isNaN(value) && value !== '') {
            calcModPower();
            calcClubPower();
            calcEventPower();
            calcDisplayPower();
            calcDisplayParams();
        } else {
            console.log("bad number");
        }
    });
});

/*
    Add a card to team
*/
function populateTeam(selection, cardId) {
    if (cardId) {
        var img = document.createElement("img");
        img.id = selection + "_charImage";
        img.src = "https://miyu-data.qwewqa.xyz/ondemand/card_icon/" + cards[cardId].icon + ".jpg";
        img.width = '100';
        img.height = '100';
        img.title = cards[cardId].character.toLowerCase();
        if (document.getElementById(selection + "_charImageWrapper").hasChildNodes()) {
            document.getElementById(selection + "_charImageWrapper").removeChild(document.getElementById(selection + "_charImageWrapper").firstChild);
        }
        document.getElementById(selection + "_charImageWrapper").appendChild(img);
        document.getElementById(selection + "_id").innerHTML = cardId;
        document.getElementById(selection + "_eventId").innerHTML = cards[cardId].eventId;
        document.getElementById(selection + "_rarity").innerHTML = cards[cardId].rarity;
        document.getElementById(selection + "_char").innerHTML = cards[cardId].character.toLowerCase();
        document.getElementById(selection + "_charfull").innerHTML = cards[cardId].character + ' - ' + cards[cardId].cardname;

        var heart = cards[cardId].heart;
        var technical = cards[cardId].technical;
        var physical = cards[cardId].physical;
        var tempHeart = localStats.get(cardId + "_heart");
        if (tempHeart) {
            heart = parseInt(tempHeart);
        }
        var tempTech = localStats.get(cardId + "_tech");
        if (tempTech) {
            technical = parseInt(tempTech);
        }
        var tempPhys = localStats.get(cardId + "_phys");
        if (tempPhys) {
            physical = parseInt(tempPhys);
        }

        document.getElementById(selection + "_heartbase").innerHTML = heart;
        document.getElementById(selection + "_techbase").innerHTML = technical;
        document.getElementById(selection + "_physbase").innerHTML = physical;
        document.getElementById(selection + "_pskill").innerHTML = cards[cardId].passive;

        // Check if Power % exists
        var powerPerc = localPower.get(cardId + "_powerPerc") || 0;
        document.getElementById(selection + "_powerPerc").value = powerPerc;

        // check if Skill was changed, if not, set default
        var skill = Math.round(cards[cardId].skill * 100); // default skill

        // Skill from Old Growth
        var tempSkill = parseFloat(localStats.get(cardId + "_skill"));
        if (tempSkill) {
            skill = Math.round(tempSkill * 100);
        }

        // Skill from New Growth
        tempSkill = parseFloat(localPower.get(cardId + "_skill"));
        if (tempSkill) {
            skill = tempSkill;
        }

        setSlotSkill(selection, skill,
            localPower.get(cardId + "_skillType"),
            localPower.get(cardId + "_skillPerfect"),
            localPower.get(cardId + "_skillDur"));

        // Check if ET exists
        var et = localEt.get(cardId) || 0;
        document.getElementById(selection + "_et").value = et;
        $.refreshSelect3(selection);

        document.getElementById(selection + "_unit").innerHTML = cards[cardId].unit;
        document.getElementById(selection + "_type").innerHTML = cards[cardId].type;
        updateSlotBadges(selection);



        return true;
    } else {
        var img = document.createElement("img");
        img.src = "../icons/icon_none.png";
        img.width = '100';
        img.height = '100';
        if (document.getElementById(selection + "_charImageWrapper").hasChildNodes()) {
            document.getElementById(selection + "_charImageWrapper").removeChild(document.getElementById(selection + "_charImageWrapper").firstChild);
        }
        document.getElementById(selection + "_charImageWrapper").appendChild(img);
        return false;
    }
}

/*
    Fill out the card stats when selecting a card to add to team
*/
function fillStat(cardId) {

    if (cardId == null) {
        if (document.getElementById("charImageWrapper").hasChildNodes()) {
            document.getElementById("charImageWrapper").removeChild(document.getElementById("charImageWrapper").firstChild);
            document.getElementById("unitImageWrapper").removeChild(document.getElementById("unitImageWrapper").firstChild);
            document.getElementById("typeImageWrapper").removeChild(document.getElementById("typeImageWrapper").firstChild);
            document.getElementById("imgwrapper").removeChild(document.getElementById("imgwrapper").firstChild);
            setPickText("", "", "", "");
            document.getElementById("addnew_heart").innerHTML = "";
            document.getElementById("addnew_tech").innerHTML = "";
            document.getElementById("addnew_phys").innerHTML = "";
            document.getElementById("addnew_total").innerHTML = "";
        }
        return;
    }

    var obj = standardArray.find(item => item.id === parseInt(cardId));
    // Same basis as the team slot it would replace (see teamStatsFor)
    var stats = teamStatsFor(cardId);
    document.getElementById("addnew_heart").innerHTML = stats.heart;
    document.getElementById("addnew_tech").innerHTML = stats.tech;
    document.getElementById("addnew_phys").innerHTML = stats.phys;
    document.getElementById("addnew_total").innerHTML = stats.heart + stats.tech + stats.phys;
    var skill = Math.round(obj.skill * 100);
    setPickText(obj.character + " - " + obj.cardname, skill.toString() + "%", obj.passive, "+" + stats.et);

    var img = document.createElement("img");
    img.src = "https://miyu-data.qwewqa.xyz/ondemand/card_icon/" + obj.icon.toString() + ".jpg";
    img.classList.add("img-thumbnail");
    img.style = 'margin-left:auto;margin-right:auto;display:block';
    img.width = '100';
    img.height = '100';
    img.title = obj.character;
    if (document.getElementById("imgwrapper").hasChildNodes()) {
        document.getElementById("imgwrapper").removeChild(document.getElementById("imgwrapper").firstChild);
    }
    document.getElementById("imgwrapper").appendChild(wrapCardIcon(img, obj.unit, obj.type, stats.et));
    
    img = document.createElement('img');
    img.src = "../icons/icon_" + obj.character.toLowerCase() + ".png";
    img.width = '30';
    img.height = '30';
    img.title = obj.character
    if (document.getElementById("charImageWrapper").hasChildNodes()) {
        document.getElementById("charImageWrapper").removeChild(document.getElementById("charImageWrapper").firstChild);
    }
    document.getElementById("charImageWrapper").appendChild(img);

    img = document.createElement('img');
    img.width = '30';
    img.height = '30';
    img.title = obj.unit
    img.src = "../icons/icon_" + obj.unit.toLowerCase() + ".png";
    if (document.getElementById("unitImageWrapper").hasChildNodes()) {
        document.getElementById("unitImageWrapper").removeChild(document.getElementById("unitImageWrapper").firstChild);
    }
    document.getElementById("unitImageWrapper").appendChild(img);

    img = document.createElement('img');
    img.width = '30';
    img.height = '30';
    img.title = obj.type
    img.src = "../icons/type_" + obj.type.toLowerCase() + ".png";
    if (document.getElementById("typeImageWrapper").hasChildNodes()) {
        document.getElementById("typeImageWrapper").removeChild(document.getElementById("typeImageWrapper").firstChild);
    }
    document.getElementById("typeImageWrapper").appendChild(img);
}

// ---- Card icons with unit, style and Extra Training drawn on top ----
// Wraps a card <img> so the unit icon sits top-left, the style icon top-right and,
// for Extra Training +1 or more, a numbered diamond bottom-right.
function wrapCardIcon(img, unit, type, et) {
    var wrap = document.createElement("span");
    wrap.className = "cardIcon";
    wrap.appendChild(img);
    setCardIconBadges(wrap, unit, type, et);
    return wrap;
}

function setCardIconBadges(wrap, unit, type, et) {
    wrap.querySelectorAll(".cardIconBadge").forEach(function(b) { b.remove(); });
    if (unit) {
        var u = document.createElement("img");
        u.className = "cardIconBadge cardIconUnit";
        u.src = "../icons/icon_" + unit.toLowerCase() + ".png";
        u.alt = "";
        u.title = unit;
        wrap.appendChild(u);
    }
    if (type) {
        var t = document.createElement("img");
        t.className = "cardIconBadge cardIconType";
        t.src = "../icons/type_" + type.toLowerCase() + ".png";
        t.alt = "";
        t.title = type;
        wrap.appendChild(t);
    }
    if (parseInt(et) >= 1) {
        var e = document.createElement("span");
        e.className = "cardIconBadge cardIconEt";
        e.title = "Extra Training +" + et;
        e.innerHTML = "<span>" + parseInt(et) + "</span>";
        wrap.appendChild(e);
    }
}

// Draw (or refresh) the badges on a team slot's card image from that slot's current values.
function updateSlotBadges(selection) {
    var img = document.getElementById(selection + "_charImage");
    if (!img || document.getElementById(selection + "_id").innerHTML === "") return;
    var wrap = img.parentElement;
    if (!wrap.classList.contains("cardIcon")) {
        wrap = document.createElement("span");
        wrap.className = "cardIcon";
        img.replaceWith(wrap);
        wrap.appendChild(img);
    }
    setCardIconBadges(wrap,
        document.getElementById(selection + "_unit").innerHTML,
        document.getElementById(selection + "_type").innerHTML,
        document.getElementById(selection + "_et").value);
}

// Fill the card picker's name and detail text
function setPickText(name, skill, passive, et) {
    document.getElementById("pickCardName").textContent = name;
    document.getElementById("pickSkill").textContent = skill;
    document.getElementById("pickPassive").textContent = passive;
    document.getElementById("pickEt").textContent = et;
}

/*
    Generate the main card selector object
*/
function displayCardsDropdown(arr) {

    var label = document.createElement("label");
    label.innerHTML = "Choose a card:";
    label.htmlFor = "cards";
    label.className = "form-label fw-bold d-block mb-1";

    if (arr.length == 0) {
        var nocard = document.createElement("label");
        nocard.innerHTML = "No cards meet the filter criteria";
        nocard.style.paddingLeft = "10px";
        nocard.style.color = "red";
        document.getElementById("cardDropdown").appendChild(label);
        document.getElementById("cardDropdown").appendChild(nocard);
        fillStat(null);
        return;
    }

    var select = document.createElement("select");
    select.name = "cards";
    select.id = "cards";
    select.classList.add("selectpicker");
    select.setAttribute("data-live-search","true");
    select.setAttribute("data-width","100%");
    select.setAttribute("data-size","10");

    var sortObj = document.querySelector('input[name="sortOptions"]:checked');
    var sort;
    if (sortObj) {
        sort = sortObj.value;
    }

    for(let i = 0; i < arr.length; i++) {
        option = document.createElement("option");
        option.value = arr[i].id;
        var rarityText = arr[i].rarity;
        if (rarityText !== "SP") {
            rarityText = rarityText + "★ ";
        } else {
            rarityText = rarityText + " ";
        }
        var sortValue = "";
        if (sort !== "None") {
            if (sort === "totalpower") {
                sortValue = " - " + arr[i].totalpower;
            } else if (sort === "heart") {
                sortValue = " - " + arr[i].heart;
            } else if (sort === "technical") {
                sortValue = " - " + arr[i].technical;
            } else if (sort === "physical") {
                sortValue = " - " + arr[i].physical;
            }
        }
        option.text = rarityText + arr[i].character + ' - ' + arr[i].cardname + sortValue;
        // Extra search words: style, unit and passive, plus the name so that
        // mixed searches like "rinku cool" match within one field
        var unitInfo = units.find(function(u) { return u.unit === arr[i].unit; });
        option.setAttribute("data-tokens", [arr[i].character, arr[i].cardname, arr[i].type, arr[i].unit,
            unitInfo ? unitInfo.display : "", arr[i].passive].join(" "));
        option.setAttribute("data-content","<img src='../icons/type_" + arr[i].type.toLowerCase() + ".png' width='20' height='20'></img>" + ' ' + option.text);
        select.appendChild(option);
    }

    document.getElementById("cardDropdown").appendChild(label);
    document.getElementById("cardDropdown").appendChild(select);
    
    fillStat(arr[0].id);
}

const sort_by = (field, reverse, primer) => {
    const key = primer ?
        function(x) {
            return primer(x[field])
        } :
        function(x) {
            return x[field]
        };
    reverse = !reverse ? 1 : -1;
  
    return function(a, b) {
        return a = key(a), b = key(b), reverse * ((a > b) - (b > a));
    }
}

const default_sort = () => {
    return function(a, b) {
        return -1 * ((parseInt(a.rarity) > parseInt(b.rarity)) - (parseInt(b.rarity) > parseInt(a.rarity))) ||
            (a.character.toUpperCase() > b.character.toUpperCase()) - (b.character.toUpperCase() > a.character.toUpperCase()) ||
            (a.cardname.toUpperCase() > b.cardname.toUpperCase()) - (b.cardname.toUpperCase() > a.cardname.toUpperCase());
    }
}

function refreshFilters() {
    var boxes = document.getElementsByClassName("filter_clear");
    for (let x of boxes) {
        x.checked = false;
    }
    generateFilters(cardArray);
}

// Apply filters when a filter is clicked
function generateFilters(arr) {

    // Remove old dropdown
    var elem = document.getElementById("cardDropdown");
    if (elem) {
        elem.remove();
        var newElem = document.createElement("div");
        newElem.id = "cardDropdown";
        document.getElementById("cardDropdown_wrapper").appendChild(newElem);
    }

    // Sort functions
    var sort = document.querySelector('input[name="sortOptions"]:checked').value;
    if (!sort || sort === "None" || sort === 'null' || sort === 'undefined' || sort === "") {
        arr.sort(default_sort());
    } else if (sort === "totalpower" || sort === "heart" || sort === "technical" || sort === "physical") {
        arr.sort(sort_by(sort, true, parseInt));
    }

    // Unit filters
    var filters = document.getElementsByClassName("filter_char");
    var filterArray = [];
    var hasFilter = false;
    for (let x of filters) {
        if (x.checked) {
            hasFilter = true;
            filterArray.push(o=>o.unit.includes(x.value));
        }
    }

    if (hasFilter) {
        arr = arr.filter(o => filterArray.some(fn => fn(o)));
    }

    // Type filters
    filters = document.getElementsByClassName("filter_type");
    filterArray = [];
    hasFilter = false;
    for (let x of filters) {
        if (x.checked) {
            hasFilter = true;
            filterArray.push(o=>o.type.includes(x.value));
        }
    }

    if (hasFilter) {
        arr = arr.filter(o => filterArray.some(fn => fn(o)));
    }

    // Rarity filters
    filters = document.getElementsByClassName("filter_rarity");
    filterArray = [];
    hasFilter = false;
    for (let x of filters) {
        if (x.checked) {
            hasFilter = true;
            filterArray.push(o=>(o.rarity == x.value));
        }
    }

    if (hasFilter) {
        arr = arr.filter(o => filterArray.some(fn => fn(o)));
    }

    // Passive Skill filters
    filters = document.getElementsByClassName("filter_passive");
    filterArray = [];
    hasFilter = false;
    for (let x of filters) {
        if (x.checked) {
            hasFilter = true;
            // Card data isn't consistent about capitals ("combo Boost"), so match case-insensitively
            filterArray.push(o=>o.passive.toLowerCase().includes(x.value.toLowerCase()));
        }
    }

    if (hasFilter) {
        arr = arr.filter(o => filterArray.some(fn => fn(o)));
    }

    displayCardsDropdown(arr);

    $.refreshSelect1();
}

// Create all the character filters when the page is loaded
function createCharacterFilters() {

    var i = 1;
    units.forEach(function(x) {

        var newDiv = document.createElement("div");
        newDiv.classList.add("d4dj_filter");

        var newInput = document.createElement("input");
        newInput.type = "checkbox";
        newInput.id = "filter_" + x.unit;
        newInput.name = "filter_" + x.unit; 
        newInput.classList.add("filter_char");
        newInput.classList.add("filter_clear");
        newInput.value = x.unit;

        var newLabel = document.createElement("label");
        newLabel.setAttribute("for", "filter_" + x.unit);
        newLabel.classList.add("filter_label");
        newLabel.innerHTML = "<img src='../icons/icon_" + x.unit.toLowerCase() + ".png' width='30' height='30'></img>" + x.display;

        document.getElementById("filter-character").appendChild(newDiv);
        newDiv.appendChild(newInput);
        newDiv.appendChild(newLabel);

        if (i % 6 == 0) {
            var divBreak = document.createElement("div");
            divBreak.classList.add("w=100");
            document.getElementById("filter-character").appendChild(divBreak);
        }

        i++;
    });

    var filters = document.querySelectorAll(".filter_char");
    filters.forEach(function(x) {
        x.addEventListener("click", function() {
            generateFilters(cardArray);
        });
    });

    createParamEditor();
}

/*
    Set details and image for the selected card when adding new card to team
*/
function setReplaceCard(selection) {

    document.getElementById("idToReplace").innerHTML = selection;

    // Using the selection, set the previous card's info, if it exists
    if (document.getElementById(selection + "_charfull").innerHTML != "") {
        var heart = document.getElementById(selection + "_heartmod").innerHTML;
        var tech = document.getElementById(selection + "_techmod").innerHTML;
        var phys = document.getElementById(selection + "_physmod").innerHTML;
        var power = parseInt(heart) + parseInt(tech) + parseInt(phys);

        var source = document.getElementById(selection + "_charImage").src;
        var img = document.createElement("img");
        img.src = source;
        img.classList.add("img-thumbnail");
        img.style = 'margin-left:auto;margin-right:auto;display:block';
        img.width = '100';
        img.height = '100';
        if (document.getElementById("imgwrapperprev").hasChildNodes()) {
            document.getElementById("imgwrapperprev").removeChild(document.getElementById("imgwrapperprev").firstChild);
        }
        document.getElementById("imgwrapperprev").appendChild(wrapCardIcon(img,
            document.getElementById(selection + "_unit").innerHTML,
            document.getElementById(selection + "_type").innerHTML,
            document.getElementById(selection + "_et").value));

        document.getElementById("addold_heart").innerHTML = heart;
        document.getElementById("addold_tech").innerHTML = tech;
        document.getElementById("addold_phys").innerHTML = phys;
        document.getElementById("addold_total").innerHTML = power;
    } else {
        var img = document.createElement("img");
        img.src = "../icons/icon_none.png";
        img.width = '100';
        img.height = '100';
        img.style = 'margin-left:auto;margin-right:auto;display:block';
        if (document.getElementById("imgwrapperprev").hasChildNodes()) {
            document.getElementById("imgwrapperprev").removeChild(document.getElementById("imgwrapperprev").firstChild);
        }
        document.getElementById("imgwrapperprev").appendChild(img);
        
        document.getElementById("addold_heart").innerHTML = 0;
        document.getElementById("addold_tech").innerHTML = 0;
        document.getElementById("addold_phys").innerHTML = 0;
        document.getElementById("addold_total").innerHTML = 0;
    }
}

function calcDisplayPower() {

    var totalMainPower = 0;
    var totalClubPower = 0;
    var totalSupportPower = 0;
    var totalEventPower = 0;
    for (let i = 1; i <= 4; i++) {
        totalMainPower += parseInt(document.getElementById("m" + i + "_cardpower").innerHTML) || 0;
        totalClubPower += parseInt(document.getElementById("m" + i + "_clubbonus").innerHTML) || 0;
        totalEventPower += parseInt(document.getElementById("m" + i + "_eventbonus").innerHTML) || 0;
        totalSupportPower += parseInt(document.getElementById("s" + i + "_supportpower").innerHTML) || 0;
    }

    document.getElementById("power_main").innerHTML = totalMainPower;
    document.getElementById("power_club").innerHTML = totalClubPower;
    document.getElementById("power_support").innerHTML = totalSupportPower;

    document.getElementById("power_event").innerHTML = totalEventPower;

    var totalMedleyPower = getMedleyPower();
    document.getElementById("power_medley").innerHTML = totalMedleyPower;

    var sympathyPerc = parseFloat(getSympathyPerc() / 100);
    
    var totalPowerWithoutEventBonus = totalMainPower + totalClubPower + totalSupportPower;
    var totalPowerWithEventBonus = totalMainPower + totalClubPower + totalSupportPower + totalEventPower + totalMedleyPower;

    document.getElementById("power_sympathy").innerHTML = Math.floor(totalPowerWithEventBonus * (sympathyPerc));
    document.getElementById("power_totalwo").innerHTML = Math.floor(totalPowerWithoutEventBonus * (sympathyPerc + 1));
    document.getElementById("power_total").innerHTML = Math.floor(totalPowerWithEventBonus * (sympathyPerc + 1));
}

function getMedleyPower() {

    // Medley event cards 
    var cardSet = getCardSet("medley");

    var charList = [];
    var eventId = document.getElementById("eventid").innerHTML;
    var type = document.getElementById("eventtype").innerHTML;
    for (let x of eventList[eventId].characters.split(",")) {
        charList.push(x.toLowerCase());
    }

    var isNewType = false;
    if (cardSet.hasOwnProperty(eventId)) {
        isNewType = true;
    }

    // Medley power
    if (document.getElementById("eventtype").innerHTML === "Medley") {
        var medleyChar = document.getElementById("medleychars").value.toLowerCase();
        // New medleys give bonus power to specific card per medley
        // After combo changes, bonus power increases based on ETs (+50% base)
        if (isNewType) {
            for (let i = 1; i <= 4; i++) {
                var identifier = "m" + i;
                if ((document.getElementById(identifier + "_char").innerHTML.toLowerCase()) === medleyChar) {
                    if (isEventCard(type, identifier)) {
                        var bonus = getMedleyBonus(identifier);

                        var heart = Math.floor(parseInt(document.getElementById(identifier + "_heartmod").innerHTML) * bonus);
                        var tech = Math.floor(parseInt(document.getElementById(identifier + "_techmod").innerHTML) * bonus);
                        var phys = Math.floor(parseInt(document.getElementById(identifier + "_physmod").innerHTML) * bonus);
                        return heart + tech + phys;
                    }
                }
            }
        } else { // Old medleys gave +10% to specific character per medley
            if (medleyChar !== "none") {
                for (let i = 1; i <= 4; i++) {
                    if ((document.getElementById("m" + i + "_char").innerHTML.toLowerCase()) === medleyChar) {
                        var heart = Math.floor(parseInt(document.getElementById("m" + i + "_heartmod").innerHTML) * .1);
                        var tech = Math.floor(parseInt(document.getElementById("m" + i + "_techmod").innerHTML) * .1);
                        var phys = Math.floor(parseInt(document.getElementById("m" + i + "_physmod").innerHTML) * .1);
                        return heart + tech + phys;
                    }
                }
            }
        }
    }

    return 0;
}

// Return medley bonus power based on the card's ET
function getMedleyBonus(identifier) {
    var et = document.getElementById(identifier + "_et").value;
    var id = parseInt(document.getElementById(identifier + "_id").innerHTML);
    var rarity = standardArray.find(item => item.id === id).rarity;
    var bonus = .5;

    if (!isComboBonus()) {
        return bonus;
    }

    if (rarity == 3) {
        if (et == 0) {
            bonus = .5;
        } else if (et == 1) {
            bonus = .52;
        } else if (et == 2) {
            bonus = .54;
        } else if (et == 3) {
            bonus = .57;
        } else if (et == 4) {
            bonus = .6;
        }
    } else if (rarity == 4) {
        if (et == 0) {
            bonus = .5;
        } else if (et == 1) {
            bonus = .55;
        } else if (et == 2) {
            bonus = .6;
        } else if (et == 3) {
            bonus = .65;
        } else if (et == 4) {
            bonus = .75;
        }
    }

    return bonus;
}

/*
    Calculate the modified card power, where modified is extra training or parameter upgrades
*/
// Bonus power a card gets on the team: Power % (new Growth), Extra Training and the
// character's parameter upgrades. Returns the amount added to each stat.
function calcCardMods(heartBase, techBase, physBase, powerPercValue, et, char) {
    var powerPerc = (parseFloat(powerPercValue) || 0) / 100;
    var heartMod = Math.floor(heartBase * powerPerc);
    var techMod = Math.floor(techBase * powerPerc);
    var physMod = Math.floor(physBase * powerPerc);

    var etVal = { "1": 2000, "2": 2500, "3": 3000, "4": 4500 }[String(et)] || 0;
    if (heartBase > techBase) {
        if (heartBase > physBase) {
            heartMod += etVal;
        } else {
            physMod += etVal;
        }
    } else if (techBase > physBase) {
        techMod += etVal;
    } else {
        physMod += etVal;
    }

    heartMod += Math.floor((heartBase + heartMod) * getParam(char, 1) / 100);
    techMod += Math.floor((techBase + techMod) * getParam(char, 2) / 100);
    physMod += Math.floor((physBase + physMod) * getParam(char, 3) / 100);

    return { heart: heartMod, tech: techMod, phys: physMod };
}

// A card's stats as they would be on the team right now, on the same basis as the team
// slots: Growth-adjusted base stats plus calcCardMods. If the card is already in a slot,
// that slot's Power % and Extra Training are used (they may not be saved yet).
function teamStatsFor(cardId) {
    var id = String(cardId);
    var card = cards[id];
    var heart = parseInt(localStats.get(id + "_heart")) || card.heart;
    var tech = parseInt(localStats.get(id + "_tech")) || card.technical;
    var phys = parseInt(localStats.get(id + "_phys")) || card.physical;

    var powerPerc = localPower.get(id + "_powerPerc") || 0;
    var et = localEt.get(id) || 0;
    for (let x of ["m", "s"]) {
        for (let i = 1; i <= 4; i++) {
            if (document.getElementById(x + i + "_id").innerHTML === id) {
                powerPerc = document.getElementById(x + i + "_powerPerc").value;
                et = document.getElementById(x + i + "_et").value;
            }
        }
    }

    var mods = calcCardMods(heart, tech, phys, powerPerc, et, card.character.toLowerCase());
    return { heart: heart + mods.heart, tech: tech + mods.tech, phys: phys + mods.phys, et: et };
}

function calcModPower() {

    var types = ["m","s"];

    for (let x of types) {
        for (let i = 1; i <=4; i++ ) {

            var cardId = document.getElementById(x + i + "_id").innerHTML;
            if (cardId === "") {
                continue;
            }

            updateSlotBadges(x + i);

            var heartBase = parseInt(document.getElementById(x + i + "_heartbase").innerText);
            var techBase = parseInt(document.getElementById(x + i + "_techbase").innerText);
            var physBase = parseInt(document.getElementById(x + i + "_physbase").innerText);
            var mods = calcCardMods(heartBase, techBase, physBase,
                document.getElementById(x + i + "_powerPerc").value,
                document.getElementById(x + i + "_et").value,
                document.getElementById(x + i + "_char").innerHTML);
            var heartMod = mods.heart;
            var techMod = mods.tech;
            var physMod = mods.phys;

            // Save modified power as base + mods
            document.getElementById(x + i + "_heartmod").innerHTML = parseInt(heartBase + heartMod);
            document.getElementById(x + i + "_techmod").innerHTML = parseInt(techBase + techMod);
            document.getElementById(x + i + "_physmod").innerHTML = parseInt(physBase + physMod);
    
            // Display the base + mods as a string
            document.getElementById(x + i + "_heart").innerHTML = heartBase + " (+" + heartMod + ")";
            document.getElementById(x + i + "_tech").innerHTML = techBase + " (+" + techMod + ")";
            document.getElementById(x + i + "_phys").innerHTML = physBase + " (+" + physMod + ")";
    
            // Display total card power
            document.getElementById(x + i + "_cardpower").innerHTML = parseInt(heartBase + heartMod + techBase + techMod + physBase + physMod);

            if (x === "s") {
                // Display support power
                var suppPower = Math.floor(parseInt(heartBase + heartMod) / 4) + Math.floor(parseInt(techBase + techMod) / 4) + Math.floor(parseInt(physBase + physMod) / 4);
                document.getElementById(x + i + "_supportpower").innerHTML = suppPower;
            }
        }
    }

    // Style Up / Unit Up totals depend on who is on the main team
    refreshSkillDisplays();
}

// Anytime club items are changed, recalculate club power
function calcClubPower() {

    for (let i = 1; i <= 4; i++) {
        var clubPercGain = 0;

        for (let type0 of clubTypesDisplay) {
            clubPercGain += getClubPerc(type0, i);
            clubPercGain = Math.round((clubPercGain + Number.EPSILON) * 1000) / 1000
        }

        for (let type1 of clubTypes1) {
            clubPercGain += getClubPerc(type1, i);
            clubPercGain = Math.round((clubPercGain + Number.EPSILON) * 1000) / 1000
        }
    
        for (let type2 of clubTypes2) {
            clubPercGain += getClubPerc(type2, i);
            clubPercGain = Math.round((clubPercGain + Number.EPSILON) * 1000) / 1000
        }
    
        for (let type3 of clubTypes3) {
            clubPercGain += getClubPerc(type3, i);
            clubPercGain = Math.round((clubPercGain + Number.EPSILON) * 1000) / 1000
        }

        for (let type4 of clubTypes4) {
            clubPercGain += getClubPerc(type4, i);
            clubPercGain = Math.round((clubPercGain + Number.EPSILON) * 1000) / 1000
        }

        for (let type5 of clubTypes5) {
            clubPercGain += getClubPerc(type5, i);
            clubPercGain = Math.round((clubPercGain + Number.EPSILON) * 1000) / 1000
        }

        var heart = parseInt(document.getElementById("m" + i + "_heartmod").innerHTML) || 0;
        var tech = parseInt(document.getElementById("m" + i + "_techmod").innerHTML) || 0;
        var phys = parseInt(document.getElementById("m" + i + "_physmod").innerHTML) || 0;

        var heartClub = Math.floor(heart * clubPercGain);
        var techClub = Math.floor(tech * clubPercGain);
        var physClub = Math.floor(phys * clubPercGain);
        var clubTotal = heartClub + techClub + physClub;
    
        document.getElementById("m" + i + "_heartclub").innerHTML = heartClub;
        document.getElementById("m" + i + "_techclub").innerHTML = techClub;
        document.getElementById("m" + i + "_physclub").innerHTML = physClub;
        document.getElementById("m" + i + "_clubbonus").innerHTML = clubTotal;
    }
}

// Return the club percentage bonus for the club type and character
function getClubPerc(selectId, charId) {
    var clubItemCheck = {};
    switch (selectId) {
        case "display":
            clubItemCheck = clubItemsDisplay;
            break;
        case "djbooth":
        case "discl":
        case "discr":
            clubItemCheck = clubItems1;
            break;
        case "front":
        case "side":
        case "back":
        case "frame":
        case "light":
        case "accessory":
            clubItemCheck = clubItems2;
            break;
        case "decoration":
            clubItemCheck = clubItems3;
            break;
        case "outframe":
            clubItemCheck = clubItems4;
            break;
        case "frameline":
            clubItemCheck = clubItems5;
            break;
    }

    var clubVal = document.getElementById("club-" + selectId).value;
    var clubPerc = 0;
    if (clubItemCheck[clubVal].type === "unit") {
        if (document.getElementById("m" + charId + "_unit").innerText.toLowerCase() === clubItemCheck[clubVal].name) {
            clubPerc = clubItemCheck[clubVal].bonus;
        }
    } else if (clubItemCheck[clubVal].type === "character") {
        if (document.getElementById("m" + charId + "_char").innerText.toLowerCase() === clubItemCheck[clubVal].name) {
            clubPerc = clubItemCheck[clubVal].bonus;
        }
    } else if (clubItemCheck[clubVal].type === "type") {
        if (document.getElementById("m" + charId + "_type").innerText.toLowerCase() === clubItemCheck[clubVal].name) {
            clubPerc = clubItemCheck[clubVal].bonus;
        }
    } else {
        clubPerc = clubItemCheck[clubVal].bonus;
    }

    return clubPerc;
}

function calcEventPower() {
    var type = document.getElementById("eventtype").innerHTML;
    // For now, just assume all raids the same for Dengeki. Will need to tweak further for 1st Anni or possibly old D4FES type again
    if (type === "Raid") {
        // Power for newer special raids (dengeki, precure, quint2, etc)
        // +50% for matching char, +50% for collab

        var charList = [];
        var eventId = document.getElementById("eventid").innerHTML;
        for (let x of eventList[eventId].characters.split(",")) {
            charList.push(x.toLowerCase());
        }

        for (let i = 1; i <= 4; i++) {
            var identifier = "m" + i;
            var eventPerc = setEventPerc(type, identifier);

            // Re-run of old quints event. No power bonus except for matching card to support live room
            // which is handled in scoring section
            if (eventId == 109) {
                eventPerc = 0;    
            }

            var heartMod = parseInt(document.getElementById(identifier + "_heartmod").innerHTML) || 0;
            var techMod = parseInt(document.getElementById(identifier + "_techmod").innerHTML) || 0;
            var physMod = parseInt(document.getElementById(identifier + "_physmod").innerHTML) || 0;

            // Power for Special Raid Live
            var specialEventPerc = eventPerc;
            if (isEventCard(type, identifier)) {
                specialEventPerc += 1;
            } else {
                specialEventPerc += .5;
            }

            var heart2 = Math.floor(parseInt(heartMod) * specialEventPerc);
            var tech2 = Math.floor(parseInt(techMod) * specialEventPerc);
            var phys2 = Math.floor(parseInt(physMod) * specialEventPerc);
            var eventTotal2 = heart2 + tech2 + phys2;

            document.getElementById(identifier + "_eventbonus2").innerHTML = eventTotal2;

            // Power for Raid Live

            // Apply collab char room match power bonus
            var character = document.getElementById(identifier + "_char").innerText.toLowerCase();
            var raidChar = document.getElementById("raidchars").value.toLowerCase();
            if (type === "Raid" && isEventCard(type, identifier) && (character === raidChar)) {
                eventPerc += .5;
            }
        
            var heart = Math.floor(parseInt(heartMod) * eventPerc);
            var tech = Math.floor(parseInt(techMod) * eventPerc);
            var phys = Math.floor(parseInt(physMod) * eventPerc);
            var eventTotal = heart + tech + phys;
            document.getElementById(identifier + "_eventbonus").innerHTML = eventTotal;
        }
    } else {
        for (let i = 1; i <= 4; i++) {
            var eventPercGain = setEventPerc(type, "m" + i);

            var heartMod = parseInt(document.getElementById("m" + i + "_heartmod").innerHTML) || 0;
            var techMod = parseInt(document.getElementById("m" + i + "_techmod").innerHTML) || 0;
            var physMod = parseInt(document.getElementById("m" + i + "_physmod").innerHTML) || 0;
        
            var heart = Math.floor(parseInt(heartMod) * eventPercGain);
            var tech = Math.floor(parseInt(techMod) * eventPercGain);
            var phys = Math.floor(parseInt(physMod) * eventPercGain);
            var eventTotal = heart + tech + phys;
        
            document.getElementById("m" + i + "_eventbonus").innerHTML = eventTotal;
            document.getElementById("m" + i + "_eventbonus2").innerHTML = 0;
        }
    }
}

// Function to determine if card at specified identifier is an event card
function isEventCard(type, identifier) {
    var eventId = document.getElementById("eventid").innerHTML;
    var cardSet = getCardSet(type.toLowerCase());
    var cardList = cardSet[eventId];
    var cardNameFull = document.getElementById(identifier + "_charfull").innerHTML;
    var cardName = cardNameFull.slice(cardNameFull.indexOf("-") + 1).substring(1);
    for (let card of cardList) {
        if (cardName.includes(card)) {
            return true;
        }
    }
    return false;
}

function setEventPerc(type, identifier) {
    
    var eventId = document.getElementById("eventid").innerHTML;

    // For each char bonus, check if char matches
    var character = document.getElementById(identifier + "_char").innerText.toLowerCase();
    var charBonus = false;
    if (eventList[eventId].characters !== "None") {
        var charArray = eventList[eventId].characters.split(",");
        for (let x of charArray) {
            if (character === x.toLowerCase()) {
                charBonus = true;
            }
        }
    }

    // Check if there's a style match
    var style = document.getElementById(identifier + "_type").innerText.toLowerCase();
    var styleBonus = (style === document.getElementById("eventstyleval").innerHTML.toLowerCase());

    var charMatch = false;
    var styleMatch = false;

    var eventPerc = 0;
    if (charBonus) {
        eventPerc += getEventPercBonus(type, identifier);
        charMatch = true;
    }

    if (styleBonus) {
        eventPerc += getEventPercBonus(type, identifier);
        styleMatch = true;
    }

    if ("Yes" === document.getElementById("eventbonus").innerHTML && (charMatch && styleMatch)) {
        eventPerc += .1;
    }

    // If the event is raid and the card is an event card, double the eventPerc
    if (type === "Raid" && isEventCard(type, identifier)) {
        eventPerc = eventPerc * 2;
    }

    document.getElementById(identifier + "_eventperc").innerHTML = eventPerc;

    return eventPerc;
}

function getEventPercBonus(type, identifier) {
    var et = document.getElementById(identifier + "_et").value;
    var id = parseInt(document.getElementById(identifier + "_id").innerHTML);
    var rarity = standardArray.find(item => item.id === id).rarity;
    var bonus = .2;
    // Base Raid type bonus starts at 50%
    if (type === "Raid") {
        bonus = .5;
    }

    if (!isComboBonus()) {
        return bonus;
    }

    if (rarity == 3) {
        if (et == 0) {
            bonus += 0;
        } else if (et == 1) {
            bonus += .02;
        } else if (et == 2) {
            bonus += .04;
        } else if (et == 3) {
            bonus += .07;
        } else if (et == 4) {
            bonus += .1;
        }
    } else if (rarity == 4) {
        if (et == 0) {
            bonus += 0;
        } else if (et == 1) {
            bonus += .05;
        } else if (et == 2) {
            bonus += .1;
        } else if (et == 3) {
            bonus += .15;
        } else if (et == 4) {
            bonus += .25;
        }
    }

    return bonus;
}

// Get the total Sympathy % on team
function getSympathyPerc() {
    let isSympathyActive = false;
    let isSympathyPlusActive = false;
    let maxSympPerc = 0;
    let sympCount = 0;

    const parseSympathyValue = (skill, et) => {
        // Matches: Sympathy 2-7%  OR  Sympathy+ 3-8%
        const match = skill.match(/Sympathy\+?\s+(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)%/);
        if (!match) return 0;

        const min = parseFloat(match[1]);
        const max = parseFloat(match[2]);

        const interval = (max - min) * 100 / 400;
        return min + (interval * et);
    };

    const processCard = (prefix, i, requiresEt) => {
        const base = `${prefix}${i}`;
        const passiveSkill = document.getElementById(`${base}_pskill`).textContent;

        if (!passiveSkill.startsWith("Sympathy")) return;

        const et = Number(document.getElementById(`${base}_et`).value);
        sympCount++;

        if (!requiresEt || et >= 1) {
            isSympathyActive = true;
        }

        if (
            passiveSkill.startsWith("Sympathy+") &&
            (!requiresEt || et >= 1)
        ) {
            isSympathyPlusActive = true;
        }

        const passiveValue = parseSympathyValue(passiveSkill, et);
        maxSympPerc = Math.max(maxSympPerc, passiveValue);
    };

    for (let i = 1; i <= 4; i++) {
        processCard("m", i, false);
        processCard("s", i, true);
    }

    if (!isSympathyActive) return 0;

    const totalSymp = isSympathyPlusActive
        ? Number(document.getElementById("totalSymp").value)
        : 0;

    return (maxSympPerc * sympCount) + (totalSymp * 0.1);
}

function calcDisplayParams() {
    var totalHeart = 0;
    var totalTech = 0;
    var totalPhys = 0;

    var heartPerc = 0;
    var techPerc = 0;
    var physPerc = 0;

    for (let i = 1; i <= 4; i++) {
        totalHeart += parseInt(document.getElementById("m" + i + "_heartclub").innerHTML) || 0;
        var heartMod = parseInt(document.getElementById("m" + i + "_heartmod").innerHTML) || 0;
        totalHeart += heartMod;

        var suppMod = parseInt(document.getElementById("s" + i + "_heartmod").innerHTML) || 0;
        totalHeart += Math.floor(suppMod / 4);

        totalTech += parseInt(document.getElementById("m" + i + "_techclub").innerHTML) || 0;
        var techMod = parseInt(document.getElementById("m" + i + "_techmod").innerHTML) || 0;
        totalTech += techMod;

        suppMod = parseInt(document.getElementById("s" + i + "_techmod").innerHTML) || 0;
        totalTech += Math.floor(suppMod / 4);

        totalPhys += parseInt(document.getElementById("m" + i + "_physclub").innerHTML) || 0;
        var physMod = parseInt(document.getElementById("m" + i + "_physmod").innerHTML) || 0;
        totalPhys += physMod;

        suppMod = parseInt(document.getElementById("s" + i + "_physmod").innerHTML) || 0;
        totalPhys += Math.floor(suppMod / 4);

        var highest = "";
        if (heartMod > techMod) {
            if (heartMod > physMod) {
                highest = "heart";
            } else {
                highest = "phys";
            }
        } else if (techMod > physMod) {
            highest = "tech";
        } else if (physMod != 0) {
            highest = "phys";
        }

        if (highest === "heart") {
            heartPerc += 10;
            if (heartMod >= 21000) {
                heartPerc += Math.floor((heartMod - 20000) / 1000);
            } 
        } else if (highest === "tech") {
            techPerc += 10;
            if (techMod >= 21000) {
                techPerc += Math.floor((techMod - 20000) / 1000);
            }
        } else if (highest === "phys") {
            physPerc += 10;
            if (physMod >= 21000) {
                physPerc += Math.floor((physMod - 20000) / 1000);
            }
        }
    }

    document.getElementById("paramtotal_heart").innerHTML = totalHeart;
    document.getElementById("paramtotal_heartep").innerHTML = heartPerc + "%";
    document.getElementById("paramtotal_technical").innerHTML = totalTech;
    document.getElementById("paramtotal_technicalep").innerHTML = techPerc + "%";
    document.getElementById("paramtotal_physical").innerHTML = totalPhys;
    document.getElementById("paramtotal_physicalep").innerHTML = physPerc + "%";

    $.refreshParamSelect2();
}

function refreshTeam() {
    var types = ["m","s"];
    for (let x of types) {
        for (var i=1; i<=4; i++) {
            var selection = x + i;
            if (document.getElementById(selection + "_charImageWrapper").hasChildNodes()) {
                document.getElementById(selection + "_charImageWrapper").removeChild(document.getElementById(selection + "_charImageWrapper").firstChild);
            }
            var img = document.createElement("img");
            img.src = "../icons/icon_none.png";
            img.width = '100';
            img.height = '100';
            img.title = 'Add card to team';
            document.getElementById(selection + "_charImageWrapper").appendChild(img);
            document.getElementById(selection + "_charfull").innerHTML = "";
            document.getElementById(selection + "_id").innerHTML = "";
            document.getElementById(selection + "_eventId").innerHTML = "";
            document.getElementById(selection + "_rarity").innerHTML = "";
            document.getElementById(selection + "_char").innerHTML = "";
            document.getElementById(selection + "_unit").innerHTML = "";
            document.getElementById(selection + "_type").innerHTML = "";
            setSlotSkill(selection, "", "score", "", 9);
            document.getElementById(selection + "_pskill").innerHTML = "";
            document.getElementById(selection + "_et").value = 0;
            document.getElementById(selection + "_heartbase").innerHTML = "";
            document.getElementById(selection + "_heartmod").innerHTML = "";
            document.getElementById(selection + "_heartclub").innerHTML = "";
            document.getElementById(selection + "_heart").innerHTML = "";
            document.getElementById(selection + "_techbase").innerHTML = "";
            document.getElementById(selection + "_techmod").innerHTML = "";
            document.getElementById(selection + "_techclub").innerHTML = "";
            document.getElementById(selection + "_tech").innerHTML = "";
            document.getElementById(selection + "_physbase").innerHTML = "";
            document.getElementById(selection + "_physmod").innerHTML = "";
            document.getElementById(selection + "_physclub").innerHTML = "";
            document.getElementById(selection + "_phys").innerHTML = "";
            document.getElementById(selection + "_cardpower").innerHTML = "";
            document.getElementById(selection + "_clubbonus").innerHTML = "";
            document.getElementById(selection + "_eventbonus").innerHTML = "";
            document.getElementById(selection + "_eventbonus2").innerHTML = "";
            document.getElementById(selection + "_supportpower").innerHTML = "";
            $.refreshSelect3(selection);
        }
    }
}

function refreshParamSelects() {

    // removeData() has already emptied localParam; show the zeros in the editor
    refreshParamEditor();
}

var units = [
    {
        "unit":"HapiAra",
        "display":"Happy Around"
    },
    {
        "unit":"Peaky",
        "display":"Peaky P-Key"
    },
    {
        "unit":"Photon",
        "display":"Photon Maiden"
    },
    {
        "unit":"Mermaid",
        "display":"Merm4id"
    },
    {
        "unit":"Rondo",
        "display":"RONDO"
    },
    {
        "unit":"LyriLily",
        "display":"Lyrical Lily"
    },
    {
        "unit":"CallofArtemis",
        "display":"Call of Artemis"
    },
    {
        "unit":"Unichord",
        "display":"UniChØrd"
    },
    {
        "unit":"Abyssmare",
        "display":"Abyssmare"
    },
    {
        "unit":"Doggo",
        "display":"A Bad Cynic Doggo"
    },
    {
        "unit":"Egoegg",
        "display":"EGOEGG"
    }
    // {
    //     "unit":"Common",
    //     "display":"Other"
    // }
];

var characters = ["Rinku", "Maho", "Muni", "Rei", "Kyoko", "Shinobu", "Yuka", "Esora", "Saki", "Ibuki", "Towa", "Noa", "Rika", "Marika", "Saori", "Dalia", 
                    "Tsubaki", "Nagisa", "Hiiro", "Aoi", "Miyu", "Haruna", "Kurumi", "Miiko", "Michiru", "Lumina", "Kokoa", "Hayate", "Neo", "Sophia", "Elsie", "Weronika",
                     "Toka", "Shano", "Mana", "Airi", "Eimi", "Bell", "Shika", "Date-chan", "Hare", "Raika", "Jiu", "Mikumo"];