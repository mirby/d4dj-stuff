// Shared helpers for every D4DJ Tools page (Team Builder, EN Events, Parking Calculator,
// D4DJ Birthdays, Medley Sections):
// the top nav bar, the footer, light/dark theme, toasts and tap-friendly tooltips.
//
// Use: put <nav id="siteNav" data-page="team-builder"></nav> at the top of <body>,
// followed by <script src="../common/site.js"></script>. Anything inside the <nav>
// (e.g. a search form) is moved to the right-hand side of the bar.
// Pages whose <html> has a data-bs-theme attribute get the dark-mode toggle.

var SITE_BASE = new URL("../", (document.currentScript && document.currentScript.src) || location.href).href;

var SITE_PAGES = [
    { id: "team-builder", label: "Team Builder", href: SITE_BASE + "ep-calc/index.html" },
    { id: "en-events", label: "EN Events", href: SITE_BASE + "enrank/index.html" },
    { id: "towa-web", label: "Towa Web", href: "https://hamzaabamboo.github.io/muni-web/en", external: true },
    { id: "discord", label: "D4DJ Discord", href: "https://discord.gg/d4dj", external: true },
    { id: "extra", label: "Extra", children: [
        // No nav bar on this page, so it opens in a new tab like the external sites
        { id: "timestamp", label: "Discord Timestamp Helper", href: SITE_BASE + "tools/timestamp.html", external: true },
        { id: "birthdays", label: "D4DJ Birthdays", href: SITE_BASE + "tools/birthday.html" },
        { id: "parking-calc", label: "Parking Calculator", href: SITE_BASE + "parkingcalc/parkingcalc.html" },
        { id: "medley-sections", label: "Medley Sections", href: SITE_BASE + "tools/medleysections.html" }
    ] }
];

function themeEnabled() {
    return document.documentElement.hasAttribute("data-bs-theme");
}

// Apply the saved theme right away so the page doesn't flash light first.
(function() {
    var saved = window.localStorage.getItem("mode");
    if (themeEnabled() && (saved === "dark" || saved === "light")) {
        document.documentElement.setAttribute("data-bs-theme", saved);
    }
})();

function currentTheme() {
    return document.documentElement.getAttribute("data-bs-theme") === "dark" ? "dark" : "light";
}

function setMode(mode) {
    if (!themeEnabled()) return;
    document.documentElement.setAttribute("data-bs-theme", mode);
    if (document.body) {
        document.body.classList.toggle("dark-mode", mode === "dark");
        document.body.classList.toggle("light-mode", mode === "light");
    }
    window.localStorage.setItem("mode", mode);

    var toggle = document.getElementById("darkModeToggle");
    if (toggle) {
        // Show what a click switches to.
        var next = mode === "dark" ? "light" : "dark";
        toggle.textContent = next === "dark" ? "☾" : "☀";
        toggle.title = "Switch to " + next + " mode";
        toggle.setAttribute("aria-label", toggle.title);
    }
    document.dispatchEvent(new CustomEvent("themechange", { detail: mode }));
}

// Kept for the pages that still call it on load; the nav wires the toggle itself.
function setInitialTheme() {
    setMode(currentTheme());
}

function guessPage() {
    var path = location.pathname;
    if (path.indexOf("/enrank/") !== -1) return "en-events";
    if (path.indexOf("/parkingcalc/") !== -1) return "parking-calc";
    if (/\/tools\/timestamp\.html$/.test(path)) return "timestamp";
    if (/\/tools\/birthday\.html$/.test(path)) return "birthdays";
    if (/\/tools\/medleysections\.html$/.test(path)) return "medley-sections";
    if (/\/ep-calc\/(index\.html)?$/.test(path)) return "team-builder";
    return "";
}

function buildSiteNav() {
    var nav = document.getElementById("siteNav");
    if (nav && nav.dataset.built) return;
    if (!nav) {
        nav = document.createElement("nav");
        nav.id = "siteNav";
        document.body.insertBefore(nav, document.body.firstChild);
    }
    var page = nav.dataset.page || guessPage();

    // Keep whatever the page put inside the nav (e.g. EN Events' search form).
    var extras = document.createElement("div");
    extras.className = "site-nav-extras";
    while (nav.firstChild) extras.appendChild(nav.firstChild);

    var linkAttrs = function(p, active) {
        return (active ? ' aria-current="page"' : '') + ' href="' + p.href + '"' +
            (p.external ? ' target="_blank" rel="noopener"' : '');
    };
    var linkText = function(p) {
        return p.label + (p.external ? ' <span class="site-nav-ext" aria-hidden="true">↗</span>' : '');
    };
    var links = SITE_PAGES.map(function(p) {
        if (p.children) {
            // A dropdown; it shows as active when one of its pages is open
            var hasActive = p.children.some(function(c) { return c.id === page; });
            return '<li class="nav-item dropdown">' +
                '<a class="nav-link dropdown-toggle' + (hasActive ? ' active' : '') + '" href="#" role="button" ' +
                    'data-bs-toggle="dropdown" aria-expanded="false">' + p.label + '</a>' +
                '<ul class="dropdown-menu">' + p.children.map(function(c) {
                    var active = c.id === page;
                    return '<li><a class="dropdown-item' + (active ? ' active' : '') + '"' + linkAttrs(c, active) + '>' +
                        linkText(c) + '</a></li>';
                }).join("") + '</ul></li>';
        }
        var active = p.id === page;
        return '<li class="nav-item"><a class="nav-link' + (active ? ' active' : '') + '"' + linkAttrs(p, active) + '>' +
            linkText(p) + '</a></li>';
    }).join("");

    nav.className = "navbar navbar-expand-lg bg-dark";
    nav.setAttribute("data-bs-theme", "dark");
    nav.setAttribute("aria-label", "D4DJ Tools");
    nav.innerHTML =
        '<div class="container-fluid site-nav-inner">' +
            '<a class="navbar-brand" href="' + SITE_BASE + 'ep-calc/index.html">D4DJ Tools</a>' +
            '<div class="d-flex align-items-center gap-2 order-lg-last">' +
                (themeEnabled() ? '<button id="darkModeToggle" type="button" class="btn btn-outline-light btn-sm"></button>' : '') +
                '<button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#siteNavLinks" ' +
                    'aria-controls="siteNavLinks" aria-expanded="false" aria-label="Toggle navigation">' +
                    '<span class="navbar-toggler-icon"></span></button>' +
            '</div>' +
            '<div class="collapse navbar-collapse" id="siteNavLinks">' +
                '<ul class="navbar-nav me-auto">' + links + '</ul>' +
            '</div>' +
        '</div>';
    if (extras.querySelector("*")) {
        document.getElementById("siteNavLinks").appendChild(extras);
    }
    nav.dataset.built = "1";

    var toggle = document.getElementById("darkModeToggle");
    if (toggle) {
        toggle.addEventListener("click", function() {
            setMode(currentTheme() === "dark" ? "light" : "dark");
        });
        setMode(currentTheme());
    }
}

// Footer at the bottom of every page that has the nav bar.
function buildSiteFooter() {
    if (document.getElementById("siteFooter")) return;
    var footer = document.createElement("footer");
    footer.id = "siteFooter";
    // Always dark, like the nav bar
    footer.className = "bg-dark";
    footer.setAttribute("data-bs-theme", "dark");
    footer.innerHTML = '<div class="site-footer-inner">Created by Mirby</div>';
    document.body.appendChild(footer);

    // On pages shorter than the window, add space above the footer so it sits at the
    // bottom instead of leaving a blank strip under it. Recalculated whenever the
    // window or the page content changes size.
    var MIN_GAP = 32;
    var placeFooter = function() {
        var current = parseFloat(footer.style.marginTop) || MIN_GAP;
        var contentBottom = footer.getBoundingClientRect().top + window.scrollY - current;
        var footerHeight = footer.getBoundingClientRect().height;
        // Exact (not rounded) so there's no 1px strip left at the bottom
        var gap = Math.max(MIN_GAP, window.innerHeight - contentBottom - footerHeight);
        if (Math.abs(gap - current) > 0.1 || !footer.style.marginTop) footer.style.marginTop = gap + "px";
    };
    placeFooter();
    window.addEventListener("resize", placeFooter);
    window.addEventListener("load", placeFooter);
    // Tabs, collapsible sections and clicks are the usual ways a page changes height
    ["shown.bs.tab", "shown.bs.collapse", "hidden.bs.collapse"].forEach(function(name) {
        document.addEventListener(name, placeFooter);
    });
    document.addEventListener("click", function() { setTimeout(placeFooter, 0); });
    if (window.ResizeObserver) {
        // Watch the page's content blocks rather than <body>: the body's height includes
        // this gap, and changing what's being watched from inside the watcher can make
        // the browser skip updates.
        var observer = new ResizeObserver(placeFooter);
        Array.prototype.forEach.call(document.body.children, function(el) {
            if (el !== footer && el.tagName !== "SCRIPT") observer.observe(el);
        });
    }
}

// Small non-blocking message in the corner, in place of alert().
// type: "success" | "info" | "warning" | "danger"
function showToast(message, type, delay) {
    var holder = document.getElementById("toastHolder");
    if (!holder) {
        holder = document.createElement("div");
        holder.id = "toastHolder";
        holder.className = "toast-container position-fixed bottom-0 end-0 p-3";
        document.body.appendChild(holder);
    }
    var el = document.createElement("div");
    el.className = "toast align-items-center border-0 text-bg-" + (type || "success");
    el.setAttribute("role", "status");
    el.setAttribute("aria-live", "polite");
    el.innerHTML =
        '<div class="d-flex"><div class="toast-body"></div>' +
        '<button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button></div>';
    el.querySelector(".toast-body").textContent = message;
    holder.appendChild(el);

    if (window.bootstrap && bootstrap.Toast) {
        var t = new bootstrap.Toast(el, { delay: delay || 3000 });
        el.addEventListener("hidden.bs.toast", function() { el.remove(); });
        t.show();
    } else {
        el.classList.add("show");
        setTimeout(function() { el.remove(); }, delay || 3000);
    }
}

// Tooltips (.tip > .tip-text) open on hover with a mouse, and on tap / keyboard focus.
function initTips() {
    document.querySelectorAll(".tip").forEach(function(tip) {
        if (!tip.hasAttribute("tabindex")) tip.setAttribute("tabindex", "0");
    });
    document.addEventListener("click", function(e) {
        var tip = e.target.closest ? e.target.closest(".tip") : null;
        document.querySelectorAll(".tip.open").forEach(function(t) {
            if (t !== tip) t.classList.remove("open");
        });
        // Clicks in a field inside a tooltip label shouldn't toggle it.
        if (tip && !e.target.closest("input, select, textarea, button")) {
            tip.classList.toggle("open");
            // Tapping a tooltip label shouldn't jump focus into the input it labels.
            if (e.target.closest("label")) e.preventDefault();
        }
    });
    document.addEventListener("keydown", function(e) {
        if (e.key === "Escape") {
            document.querySelectorAll(".tip.open").forEach(function(t) { t.classList.remove("open"); });
        }
    });
}

// Build the nav now if its placeholder is already in the page, otherwise once the page is parsed.
if (document.getElementById("siteNav")) buildSiteNav();
document.addEventListener("DOMContentLoaded", function() {
    buildSiteNav();
    buildSiteFooter();
    initTips();
});
