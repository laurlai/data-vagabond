/*
 * data vagabond desktop: draggable windows, taskbar, Start menu and clock.
 * The page works without this script; it only adds the desktop behaviour.
 */
(function () {
    "use strict";

    var root = document.documentElement;
    root.classList.add("js");

    var windows = Array.prototype.slice.call(document.querySelectorAll("[data-window]"));
    var taskbarList = document.querySelector(".taskbar-items");
    var startButton = document.querySelector(".start-button");
    var startMenu = document.getElementById("start-menu");
    var clock = document.querySelector(".clock");
    var wideScreen = window.matchMedia("(min-width: 701px)");
    var topZ = 10;
    var taskButtons = {};

    function canDrag(win) {
        return wideScreen.matches && !win.classList.contains("is-maximized");
    }

    function place(win, x, y) {
        win.dataset.x = x;
        win.dataset.y = y;
        win.style.transform = "translate(" + x + "px, " + y + "px)";
    }

    function clampToViewport(win) {
        if (!wideScreen.matches) { return; }
        // Keep at least 80px of the title bar on screen so the window can be grabbed again.
        var origin = (win.offsetParent || document.body).getBoundingClientRect();
        var x = parseFloat(win.dataset.x) || 0;
        var y = parseFloat(win.dataset.y) || 0;
        var minX = 80 - origin.left - win.offsetWidth;
        var maxX = window.innerWidth - origin.left - 80;
        var minY = -(origin.top + window.scrollY);
        x = Math.min(Math.max(x, minX), maxX);
        y = Math.max(y, minY);
        place(win, x, y);
    }

    function focusWindow(win) {
        topZ += 1;
        win.style.zIndex = topZ;
        windows.forEach(function (other) {
            var active = other === win;
            other.classList.toggle("is-inactive", !active);
            var btn = taskButtons[other.id];
            if (btn) { btn.setAttribute("aria-pressed", active && !other.hidden ? "true" : "false"); }
        });
    }

    function topVisibleWindow() {
        var best = null;
        windows.forEach(function (win) {
            if (win.hidden || win.dataset.closed === "true") { return; }
            if (!best || (parseInt(win.style.zIndex, 10) || 0) > (parseInt(best.style.zIndex, 10) || 0)) {
                best = win;
            }
        });
        return best;
    }

    function minimize(win) {
        win.hidden = true;
        var btn = taskButtons[win.id];
        if (btn) { btn.setAttribute("aria-pressed", "false"); }
        var next = topVisibleWindow();
        if (next) { focusWindow(next); }
    }

    function restore(win) {
        win.hidden = false;
        focusWindow(win);
    }

    function toggleMaximize(win) {
        var maximized = win.classList.toggle("is-maximized");
        var btn = win.querySelector('[data-action="maximize"]');
        if (btn) {
            btn.setAttribute("aria-label", maximized ? "Restore" : "Maximize");
            btn.firstElementChild.textContent = maximized ? "❐" : "□";
        }
        focusWindow(win);
    }

    function closeWindow(win) {
        win.hidden = true;
        win.dataset.closed = "true";
        var btn = taskButtons[win.id];
        if (btn && btn.parentNode) { btn.parentNode.remove(); }
        delete taskButtons[win.id];
        var next = topVisibleWindow();
        if (next) { focusWindow(next); }
    }

    function addTaskButton(win) {
        if (!taskbarList) { return; }
        var title = win.querySelector(".title-bar-text");
        var li = document.createElement("li");
        var btn = document.createElement("button");
        btn.type = "button";
        btn.setAttribute("aria-pressed", "false");
        btn.innerHTML = title ? title.innerHTML : win.id;
        btn.querySelectorAll("[id]").forEach(function (el) { el.removeAttribute("id"); });
        btn.addEventListener("click", function () {
            var isActive = !win.hidden && !win.classList.contains("is-inactive");
            if (isActive) { minimize(win); } else { restore(win); }
        });
        li.appendChild(btn);
        taskbarList.appendChild(li);
        taskButtons[win.id] = btn;
    }

    function enableDrag(win) {
        var handle = win.querySelector("[data-drag-handle]");
        if (!handle) { return; }
        var start = null;

        handle.addEventListener("pointerdown", function (event) {
            if (event.button !== 0 || event.target.closest("button") || !canDrag(win)) { return; }
            start = {
                id: event.pointerId,
                px: event.clientX,
                py: event.clientY,
                x: parseFloat(win.dataset.x) || 0,
                y: parseFloat(win.dataset.y) || 0
            };
            handle.setPointerCapture(event.pointerId);
            focusWindow(win);
            event.preventDefault();
        });

        handle.addEventListener("pointermove", function (event) {
            if (!start || event.pointerId !== start.id) { return; }
            place(win, start.x + event.clientX - start.px, start.y + event.clientY - start.py);
        });

        function stop(event) {
            if (!start || event.pointerId !== start.id) { return; }
            start = null;
            clampToViewport(win);
        }
        handle.addEventListener("pointerup", stop);
        handle.addEventListener("pointercancel", stop);

        handle.addEventListener("dblclick", function (event) {
            if (event.target.closest("button") || !wideScreen.matches) { return; }
            toggleMaximize(win);
        });
    }

    windows.forEach(function (win, index) {
        place(win, 24 + index * 28, 12 + index * 28);
        addTaskButton(win);
        enableDrag(win);

        win.addEventListener("pointerdown", function () { focusWindow(win); });
        win.addEventListener("focusin", function () { focusWindow(win); });

        win.querySelectorAll("[data-action]").forEach(function (btn) {
            btn.addEventListener("click", function () {
                var action = btn.getAttribute("data-action");
                if (action === "minimize") { minimize(win); }
                else if (action === "maximize") { toggleMaximize(win); }
                else if (action === "close") { closeWindow(win); }
            });
        });
    });

    if (windows.length) { focusWindow(windows[windows.length - 1]); }

    window.addEventListener("resize", function () {
        windows.forEach(function (win) {
            if (!wideScreen.matches) { win.classList.remove("is-maximized"); }
            clampToViewport(win);
        });
    });

    // Start menu
    function setMenu(open) {
        if (!startButton || !startMenu) { return; }
        startMenu.hidden = !open;
        startButton.setAttribute("aria-expanded", open ? "true" : "false");
        if (open) {
            var first = startMenu.querySelector("a");
            if (first) { first.focus(); }
        }
    }

    if (startButton && startMenu) {
        startButton.addEventListener("click", function (event) {
            event.stopPropagation();
            setMenu(startMenu.hidden);
        });
        document.addEventListener("click", function (event) {
            if (!startMenu.hidden && !startMenu.contains(event.target)) { setMenu(false); }
        });
        document.addEventListener("keydown", function (event) {
            if (event.key === "Escape" && !startMenu.hidden) {
                setMenu(false);
                startButton.focus();
            }
        });
    }

    // Clock
    function tick() {
        if (!clock) { return; }
        var now = new Date();
        clock.textContent = now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
        clock.setAttribute("datetime", now.toISOString());
    }
    tick();
    setInterval(tick, 15000);
})();
