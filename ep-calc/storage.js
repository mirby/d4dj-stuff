var localEt = new Map();
var localStats = new Map();
var localParam = new Map();
var localPower = new Map();

// Re-draw the dropdowns after their values were set from saved data.
function refreshRestoredPickers() {
    $('select.selectpicker').selectpicker('refresh');
}

function recalcAll() {
    calcModPower();
    calcClubPower();
    calcEventPower();
    calcDisplayPower();
    calcDisplayParams();
}

jQuery(function($) {
    // Restore saved data as soon as the page is parsed, without waiting for every image to load.
    (function restoreSavedData() {

        // Initialize any saved data
        var storage = window.localStorage;

        // Check first time user
        if (storage.getItem("firstTime") == null) {
            showToast("New here? Check out the Help Docs tab for tips to get you started!", "info", 8000);
            storage.setItem("firstTime", "false");
        }

        // Set mode theme
        setInitialTheme();

        // Initialize growth updates
        var obj = JSON.parse(storage.getItem("growth"));
        if (obj) {
            localStats = new Map(obj);
        }

        // Initialize new growth updates
        var obj = JSON.parse(storage.getItem("newGrowth"));
        if (obj) {
            localPower = new Map(obj);
        }

        // Initialize extra training
        var obj = JSON.parse(storage.getItem("et"));
        if (obj) {
            localEt = new Map(obj);
        }

        // Initialize param
        var obj = JSON.parse(storage.getItem("param"));
        if (obj) {
            if (storage.getItem("needsparampatch") == null) {
                patchParam(obj);
                storage.setItem("needsparampatch", "false");
            } else {
                localParam = new Map(obj);
            }
        }
        
        // Initialize the card selectors
        fillStat(document.getElementById("cards").value);
        populateStats(document.getElementById("growthCards").value);

        // Display growth-able cards chart
        displayGrowthCardChart(cardArray2);

        // Start on the profile last saved or loaded (see rememberProfile)
        var lastProfile = storage.getItem("currentProfile");
        if (/^[1-5]$/.test(lastProfile || "")) {
            document.getElementById("profsel").value = lastProfile;
        }
        var profile = document.getElementById("profsel").value;
        var obj = storage.getItem(profile);
        if (obj) {
    
            var jsonObj = JSON.parse(obj);
    
            // Initialize team
            if (jsonObj["team"]) {
                jsonObj["team"].forEach(function(x) {
                    for (var key in x) {
                        populateTeam(key, x[key]);
                    }
                });
            }

            // Initialize event
            if (jsonObj["event"]) {
                $("select[name=eventselector]").val(jsonObj["event"][0].eventid);
                fillEventDisplay();
            }
    
            // Initialize club
            if (jsonObj["club"]) {
                if (storage.getItem("needsclubpatch") == null) {
                    patchClub();
                    storage.setItem("needsclubpatch", "false");
                }

                jsonObj["club"].forEach(function(x) {
                    for (var key in x) {
                        $("select[name=" + key + "]").val(x[key]);
                    }
                });
            }

            var totalSymp = storage.getItem("totalSymp");
            if (totalSymp !== null && totalSymp !== '') {
                document.getElementById("totalSymp").value = storage.getItem("totalSymp");
            }
        } else {
            refreshTeam();
        }

        refreshRestoredPickers();
        refreshParamEditor();
        recalcAll();
    })();

    $('#saveData').on('click', function() {
        if ($('#teamSelectSection').hasClass('show')) {
            $('#teamSelectSection').toggleClass('show');
        }
        saveData();
    });

    $('#removeData').on('click', function() {
        if ($('#teamSelectSection').hasClass('show')) {
            $('#teamSelectSection').toggleClass('show');
        }
        removeData();
    });

    $('#loadData').on('click', function() {
        if ($('#teamSelectSection').hasClass('show')) {
            $('#teamSelectSection').toggleClass('show');
        }
        loadData();
    });

    $('#exportData').on('click', function() {
        exportSavedData();
    });

    $('#importData').on('click', function() {
        document.getElementById("importDataFile").click();
    });

    $('#importDataFile').on('change', function() {
        var file = this.files[0];
        this.value = ""; // so picking the same file again still triggers this
        if (file) importSavedData(file);
    });

    // Message left by importSavedData before it reloaded the page
    var imported = sessionStorage.getItem("teamBuilderImported");
    if (imported) {
        sessionStorage.removeItem("teamBuilderImported");
        showToast(imported, "success", 6000);
    }

    $('#printStuff').on('click', function() {
        printStuff();
    });

    $('#updateStats').on('click', function() {
        updateStats();
        displayGrowthCardChart(cardArray2);
    });

    $('#resetStats').on('click', function() {
        resetStats();
        displayGrowthCardChart(cardArray2);
    });
});

function saveData() {
    var storage = window.localStorage;

    // Currently selected profile
    var profile = document.getElementById("profsel").value;
    rememberProfile(profile);

    // Club items
    var clubItemsSave = [];
    clubItemsSave.push({"club-display":document.getElementById("club-display").value});
    clubItemsSave.push({"club-djbooth":document.getElementById("club-djbooth").value});
    clubItemsSave.push({"club-discl":document.getElementById("club-discl").value});
    clubItemsSave.push({"club-discr":document.getElementById("club-discr").value});
    clubItemsSave.push({"club-front":document.getElementById("club-front").value});
    clubItemsSave.push({"club-side":document.getElementById("club-side").value});
    clubItemsSave.push({"club-back":document.getElementById("club-back").value});
    clubItemsSave.push({"club-frame":document.getElementById("club-frame").value});
    clubItemsSave.push({"club-light":document.getElementById("club-light").value});
    clubItemsSave.push({"club-accessory":document.getElementById("club-accessory").value});
    clubItemsSave.push({"club-decoration":document.getElementById("club-decoration").value});
    clubItemsSave.push({"club-frameline":document.getElementById("club-frameline").value});
    clubItemsSave.push({"club-outframe":document.getElementById("club-outframe").value});

    // Event info
    var eventSave = [];
    eventSave.push({"eventid":document.getElementById("eventid").innerHTML});

    // Team info
    var teamSave = [];
    teamSave.push({"m1":document.getElementById("m1_id").innerText});
    teamSave.push({"m2":document.getElementById("m2_id").innerText});
    teamSave.push({"m3":document.getElementById("m3_id").innerText});
    teamSave.push({"m4":document.getElementById("m4_id").innerText});
    teamSave.push({"s1":document.getElementById("s1_id").innerText});
    teamSave.push({"s2":document.getElementById("s2_id").innerText});
    teamSave.push({"s3":document.getElementById("s3_id").innerText});
    teamSave.push({"s4":document.getElementById("s4_id").innerText});

    var merges = {
        ...{"club":clubItemsSave},
        ...{"event":eventSave},
        ...{"team":teamSave}
    }

    storage.setItem(profile, JSON.stringify(merges));

    // Power percentage and skill info (type, values, duration), per card
    for (let x of ["m", "s"]) {
        for (var i = 1; i <= 4; i++) {
            var sel = x + i;
            var id = document.getElementById(sel + "_id").innerHTML;
            if (id === "") continue;
            localPower.set(id + "_powerPerc", document.getElementById(sel + "_powerPerc").value);
            localPower.set(id + "_skill", document.getElementById(sel + "_skill").value);
            localPower.set(id + "_skillType", document.getElementById(sel + "_skillType").value);
            localPower.set(id + "_skillPerfect", document.getElementById(sel + "_skillPerfect").value);
            localPower.set(id + "_skillDur", document.getElementById(sel + "_skillDur").value);
        }
    }
    storage.setItem("newGrowth", JSON.stringify([...localPower]));

    // Extra training info
    for (var i = 1; i<= 4; i++) {
        var id = document.getElementById("m" + i + "_id").innerHTML;
        if (id !== "") {
            localEt.set(id, document.getElementById("m" + i + "_et").value);    
        }
        
        id = document.getElementById("s" + i + "_id").innerHTML;
        if (id !== "") {
            localEt.set(id, document.getElementById("s" + i + "_et").value);    
        }
    }
    storage.setItem("et", JSON.stringify([...localEt]));

    // Param info (the Param Upgrade editor keeps localParam up to date)
    storage.setItem("param",JSON.stringify([...localParam]));

    storage.setItem("totalSymp", document.getElementById("totalSymp").value);

    console.log("Profile: " + profile + ":\n" + JSON.stringify(merges));
    console.log("Parameters: " + JSON.stringify([...localParam]));
    console.log("Power percentage: " + JSON.stringify([...localPower]));
    console.log("Extra training: " + JSON.stringify([...localEt]));
    console.log("Total Sympathy: " + document.getElementById("totalSymp").value);

    // After saving, recreate the card list
    generateCardArray();
    generateFilters(cardArray);

    showToast("Saved profile " + profile + "!", "success");
}

// ---- Export / import saved data as a file ----
// Everything the Team Builder keeps in localStorage: the five profiles plus the
// per-card data shared by all of them. The theme ("mode") and other tools' data
// are left out.
var SAVE_FILE_APP = "d4dj-team-builder";
var SAVE_FILE_VERSION = 1;
var SAVED_DATA_KEYS = ["1", "2", "3", "4", "5", "et", "param", "growth", "newGrowth", "totalSymp",
    "currentProfile", "firstTime", "needsclubpatch", "needsparampatch"];

function exportSavedData() {
    var data = {};
    SAVED_DATA_KEYS.forEach(function(key) {
        var value = window.localStorage.getItem(key);
        if (value !== null) data[key] = value;
    });
    var profiles = SAVED_DATA_KEYS.slice(0, 5).filter(function(key) { return key in data; });
    if (!profiles.length && !data.et && !data.param && !data.newGrowth && !data.growth) {
        showToast("Nothing saved yet. Press Save Profile first.", "warning");
        return;
    }
    var file = {
        app: SAVE_FILE_APP,
        version: SAVE_FILE_VERSION,
        exported: new Date().toISOString(),
        data: data,
    };
    var blob = new Blob([JSON.stringify(file, null, 2)], { type: "application/json" });
    var link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    // Local date (toISOString would give the UTC date, which can be a day off)
    var now = new Date();
    var pad = function(n) { return String(n).padStart(2, "0"); };
    var localDate = now.getFullYear() + "-" + pad(now.getMonth() + 1) + "-" + pad(now.getDate());
    link.download = "d4dj-team-builder-" + localDate + ".json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function() { URL.revokeObjectURL(link.href); }, 1000);
    showToast("Exported " + profiles.length + " profile" + (profiles.length === 1 ? "" : "s") +
        " and saved card data. Unsaved changes aren't included.", "success", 6000);
}

// Check an exported file and return its data, or throw an Error saying what's wrong.
function readSaveFile(text) {
    var file;
    try {
        file = JSON.parse(text);
    } catch (e) {
        throw new Error("That file isn't valid JSON.");
    }
    if (!file || file.app !== SAVE_FILE_APP || typeof file.data !== "object" || file.data === null) {
        throw new Error("That isn't a Team Builder export file.");
    }
    if (file.version > SAVE_FILE_VERSION) {
        throw new Error("That file is from a newer version of the Team Builder.");
    }
    var data = {};
    Object.keys(file.data).forEach(function(key) {
        var value = file.data[key];
        if (SAVED_DATA_KEYS.indexOf(key) === -1 || typeof value !== "string") return;
        // Everything but totalSymp and the flags is stored as JSON; make sure it parses
        if (key !== "totalSymp" && key.indexOf("needs") !== 0 && key !== "firstTime") {
            try { JSON.parse(value); } catch (e) { throw new Error("The file's \"" + key + "\" data is damaged."); }
        }
        data[key] = value;
    });
    if (!Object.keys(data).length) {
        throw new Error("That file has no Team Builder data in it.");
    }
    return { data: data, exported: file.exported };
}

function importSavedData(file) {
    var reader = new FileReader();
    reader.onload = function() {
        var save;
        try {
            save = readSaveFile(reader.result);
        } catch (e) {
            showToast(e.message, "danger", 6000);
            return;
        }
        var profiles = SAVED_DATA_KEYS.slice(0, 5).filter(function(key) { return key in save.data; });
        var when = save.exported ? " (exported " + new Date(save.exported).toLocaleString() + ")" : "";
        if (!confirm("Import " + file.name + when + "?\n\nThis replaces all your saved profiles and card data " +
                "in this browser with the file's " + profiles.length + " profile" + (profiles.length === 1 ? "" : "s") +
                ". Export first if you want to keep what you have.")) {
            return;
        }
        var storage = window.localStorage;
        SAVED_DATA_KEYS.forEach(function(key) { storage.removeItem(key); });
        Object.keys(save.data).forEach(function(key) { storage.setItem(key, save.data[key]); });
        // Exported data is already in the current format: skip the first-visit tip and
        // the one-time conversions for very old saves
        ["firstTime", "needsclubpatch", "needsparampatch"].forEach(function(key) {
            if (!(key in save.data)) storage.setItem(key, "false");
        });
        sessionStorage.setItem("teamBuilderImported", "Imported " + profiles.length + " profile" +
            (profiles.length === 1 ? "" : "s") + " from " + file.name + ".");
        // Reload so every part of the page starts from the imported data
        location.reload();
    };
    reader.onerror = function() {
        showToast("Couldn't read that file.", "danger");
    };
    reader.readAsText(file);
}

// The profile last saved or loaded; the page opens on it after a refresh.
function rememberProfile(profile) {
    window.localStorage.setItem("currentProfile", profile);
}

function removeData() {
    var storage = window.localStorage;
    if (confirm("Are you sure you want to clear all saved data?")) {
        storage.clear();
        storage.setItem("firstTime", "false");
        storage.setItem("needsclubpatch", "false");
        storage.setItem("needsparampatch", "false");
        localEt = new Map();
        localStats = new Map();
        localParam = new Map();

        refreshClubSelects();
        refreshEventSelect();
        refreshParamSelects();
        refreshTeam();

        calcModPower();
        calcClubPower();
        calcEventPower();
        calcDisplayPower();
        calcDisplayParams();
        showToast("All saved data removed.", "warning");
    }
}

function loadData() {
    var storage = window.localStorage;

    var profile = document.getElementById("profsel").value;
    if (confirm("Are you sure you wish to load profile " + profile + "? Make sure you save first!")) {
        rememberProfile(profile);
        refreshClubSelects();
        refreshEventSelect();
        refreshTeam();
        var obj = storage.getItem(profile);
        if (obj) {
    
            var jsonObj = JSON.parse(obj);

            
    
            // Initialize team
            if (jsonObj["team"]) {
                jsonObj["team"].forEach(function(x) {
                    for (var key in x) {
                        populateTeam(key, x[key]);
                    }
                });
            }
    
            // Initialize event
            if (jsonObj["event"]) {
                $("select[name=eventselector]").val(jsonObj["event"][0].eventid);
                fillEventDisplay();
            }
    
            // Initialize club
            if (jsonObj["club"]) {
                jsonObj["club"].forEach(function(x) {
                    for (var key in x) {
                        $("select[name=" + key + "]").val(x[key]);
                    }
                });
            }

            console.log(storage.getItem("totalSymp"));
            document.getElementById("totalSymp").value = storage.getItem("totalSymp");
    
            refreshRestoredPickers();
            showToast("Loaded profile " + profile + ".", "success");
        } else {
            console.log("Profile " + profile + " does not exist.");
            showToast("Profile " + profile + " has no saved data yet.", "warning");
        }
    
        calcModPower();
        calcClubPower();
        calcEventPower();
        calcDisplayPower();
        calcDisplayParams();
    }
}

// Save the growth stats when update button is clicked
function updateStats() {
    var storage = window.localStorage;
    var id = document.getElementById("growthCards").value;
    var char = cards[id].character.toLowerCase();

    // Save ET value
    var et = document.getElementById("growthEt").value;
    localEt.set(id, et);
    storage.setItem("et", JSON.stringify([...localEt]));

    var heart = document.getElementById("growthHeartNew").value;
    var tech = document.getElementById("growthTechNew").value;
    var phys = document.getElementById("growthPhysNew").value;

    // Work backwards to get base param values
    var paramHeart = parseFloat(document.getElementById("growthParamHeart").value);
    var paramTech = parseFloat(document.getElementById("growthParamTech").value);
    var paramPhys = parseFloat(document.getElementById("growthParamPhys").value);

    localParam.set("param_" + char + "_" + 1, paramHeart);
    localParam.set("param_" + char + "_" + 2, paramTech);
    localParam.set("param_" + char + "_" + 3, paramPhys);
    storage.setItem("param", JSON.stringify([...localParam]));
    selectParamChar(char);

    heart = Math.ceil(heart / (1 + (paramHeart / 100)));
    tech = Math.ceil(tech / (1 + (paramTech / 100)));
    phys = Math.ceil(phys / (1 + (paramPhys / 100)));

    switch (et) {
        case "1":
            etVal = 2000;
            break;
        case "2":
            etVal = 2500;
            break;
        case "3":
            etVal = 3000;
            break;
        case "4":
            etVal = 4500;
            break;
        default:
            etVal = 0;
    }

    if (heart > tech) {
        if (heart > phys) {
            heart -= etVal;
        } else {
            phys -= etVal;
        }
    } else if (tech > phys) {
        tech -= etVal;
    } else {
        phys -= etVal;
    }

    var skill = document.getElementById("growthSkillNew").value;

    localStats.set(id + "_heart", heart);
    localStats.set(id + "_tech", tech);
    localStats.set(id + "_phys", phys);
    localStats.set(id + "_skill", parseFloat(skill / 100));
    storage.setItem("growth", JSON.stringify([...localStats]));

    // update any team members with updated stats
    for (let x of ["m", "s"]) {
        for (let i = 1; i <=4; i++ ) {
            var selection = x + i;
            var tempId = document.getElementById(selection + "_id").innerHTML;
            var tempChar = document.getElementById(selection + "_char").innerHTML;
            if (tempId === id) {
                document.getElementById(selection + "_heartbase").innerHTML = heart;
                document.getElementById(selection + "_techbase").innerHTML = tech;
                document.getElementById(selection + "_physbase").innerHTML = phys;
                document.getElementById(selection + "_skill").value = skill;

                document.getElementById(selection + "_et").value = et;
                $.refreshSelect3(selection);
                
                calcModPower();
                calcClubPower();
                calcEventPower();
                calcDisplayPower();
                calcDisplayParams();
            } else if (tempChar === char) { 
                calcModPower();
                calcClubPower();
                calcEventPower();
                calcDisplayPower();
                calcDisplayParams();
            }
        }
    }

    console.log("Parameters: " + JSON.stringify([...localParam]));
    console.log("Extra training: " + JSON.stringify([...localEt]));
    console.log("Upgraded Stats: " + JSON.stringify([...localStats]));

    // After saving, recreate the card list
    generateCardArray();
    generateFilters(cardArray);

    populateStats(id);
}

function resetStats() {

    var storage = window.localStorage;
    var id = document.getElementById("growthCards").value;

    // Delete the saved values
    localStats.delete(id + "_heart");
    localStats.delete(id + "_tech");
    localStats.delete(id + "_phys");
    localStats.delete(id + "_skill");
    storage.setItem("growth", JSON.stringify([...localStats]));

    // reset the base values
    var heart = cards[id].heart;
    var tech = cards[id].technical;
    var phys = cards[id].physical;
    var skill = Math.round(cards[id].skill * 100);

    // update any team members with updated stats
    for (let x of ["m", "s"]) {
        for (let i = 1; i <=4; i++ ) {
            var selection = x + i;
            var tempId = document.getElementById(selection + "_id").innerHTML;
            if (tempId === id) {
                document.getElementById(selection + "_heartbase").innerHTML = heart;
                document.getElementById(selection + "_techbase").innerHTML = tech;
                document.getElementById(selection + "_physbase").innerHTML = phys;
                document.getElementById(selection + "_skill").value = skill;

                calcModPower();
                calcClubPower();
                calcEventPower();
                calcDisplayPower();
                calcDisplayParams();
                break;
            }
        }
    }

    // After saving, recreate the card list
    generateCardArray();
    generateFilters(cardArray);

    populateStats(id);
}

function printStuff() {
    var storage = window.localStorage;
    
    //storage.removeItem("newGrowth");

    //console.log(storage);

    console.log("Power %: " + JSON.stringify([...localPower]));
    console.log("Parameters: " + JSON.stringify([...localParam]));
    console.log("Extra training: " + JSON.stringify([...localEt]));
    console.log("Upgraded Stats: " + JSON.stringify([...localStats]));

}

// Changed club indices. Patches cases where people had old save data. Need to fix for each profile (if it exists)
function patchClub() {

    var storage = window.localStorage;

    for (let i = 1; i <= 5; i++) {
        var obj = storage.getItem(i.toString());
        if (obj) {
            var jsonObj = JSON.parse(obj);
            var clubJson = jsonObj["club"];
            if (!isNaN(clubJson[0]["club-display"])) {
                var newClubJson = [];
                clubJson.forEach(function(x) {
                    for (var key in x) {
                        switch (key) {
                            case "club-display":
                                newClubJson.push({[key]:clubArray1[x[key]-1]})
                                break;
                            case "club-djbooth":
                                newClubJson.push({[key]:clubArray1[x[key]-1]})
                                break;
                            case "club-discl":
                                newClubJson.push({[key]:clubArray1[x[key]-1]})
                                break;
                            case "club-discr":
                                newClubJson.push({[key]:clubArray1[x[key]-1]})
                                break;
                            case "club-front":
                                newClubJson.push({[key]:clubArray2[x[key]-1]})
                                break;
                            case "club-side":
                                newClubJson.push({[key]:clubArray2[x[key]-1]})
                                break;
                            case "club-back":
                                newClubJson.push({[key]:clubArray2[x[key]-1]})
                                break;
                            case "club-frame":
                                newClubJson.push({[key]:clubArray2[x[key]-1]})
                                break;
                            case "club-light":
                                newClubJson.push({[key]:clubArray2[x[key]-1]})
                                break;
                            case "club-accessory":
                                newClubJson.push({[key]:clubArray2[x[key]-1]})
                                break;
                            case "club-decoration":
                                newClubJson.push({[key]:clubArray3[x[key]-1]})
                                break;
                        }
                    }
                });
                jsonObj.club = newClubJson;
                storage.setItem(i.toString(), JSON.stringify(jsonObj));
            }
        }        
    }
}

// Changed param setup
function patchParam(obj) {
    var storage = window.localStorage;
    obj.forEach(function(x) {
        for (var key in x) {
            localParam.set(key, x[key]);
        }
    });
    storage.setItem("param",JSON.stringify([...localParam]));
}

