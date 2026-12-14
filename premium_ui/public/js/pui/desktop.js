// Premium UI: modern Desktop (home page).
// Adds a greeting header above Frappe's own app grid and tints every app card
// with its icon colour. Frappe's grid, folders, paging and Edit Layout are untouched.

frappe.provide("premium_ui");

(function () {
	const esc = (s) => frappe.utils.escape_html(String(s == null ? "" : s));

	// The ERP user's time zone (falls back to the system one, then the browser's).
	function zone() {
		const tz = frappe.boot.time_zone || {};
		return tz.user || tz.system || undefined;
	}
	function locale() {
		return frappe.boot.lang || undefined;
	}
	function hour12() {
		const fmt = (frappe.boot.sysdefaults && frappe.boot.sysdefaults.time_format) || "HH:mm:ss";
		return /a/i.test(fmt);
	}
	function fmt(options) {
		try {
			return new Intl.DateTimeFormat(locale(), { ...options, timeZone: zone() });
		} catch (e) {
			return new Intl.DateTimeFormat(undefined, options); // unknown zone/locale: browser default
		}
	}

	function greeting() {
		const h = parseInt(fmt({ hour: "numeric", hourCycle: "h23" }).format(new Date()), 10);
		if (h < 5) return __("Good Night");
		if (h < 12) return __("Good Morning");
		if (h < 17) return __("Good Afternoon");
		return __("Good Evening");
	}

	function first_name() {
		const full = (frappe.session.user_fullname || frappe.session.user || "").trim();
		const name = full.split(/\s+/)[0] || full;
		return name.charAt(0).toLocaleUpperCase() + name.slice(1);
	}

	function today() {
		return fmt({ weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date());
	}

	// ---- live clock (updates every second, stops when the Desktop is left) ----
	function zone_label() {
		const z = zone();
		const browser = Intl.DateTimeFormat().resolvedOptions().timeZone;
		if (!z || z === browser) return "";
		try {
			const part = fmt({ timeZoneName: "short" })
				.formatToParts(new Date())
				.find((p) => p.type === "timeZoneName");
			return part ? part.value : z;
		} catch (e) {
			return z;
		}
	}

	function start_clock(hero) {
		const time_el = hero.querySelector(".pui-clock-time");
		const ampm_el = hero.querySelector(".pui-clock-ampm");
		const date_el = hero.querySelector(".pui-desk-date-text");
		const hello_el = hero.querySelector(".pui-desk-greet");
		const f = fmt({ hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: hour12() });
		let last_date = "";
		function tick() {
			if (!hero.isConnected) return; // Desktop rebuilt or left: stop
			const now = new Date();
			const parts = f.formatToParts(now);
			const get = (t) => (parts.find((p) => p.type === t) || {}).value || "";
			time_el.textContent = `${get("hour")}:${get("minute")}:${get("second")}`;
			ampm_el.textContent = get("dayPeriod");
			const d = today();
			if (d !== last_date) {
				last_date = d;
				date_el.textContent = d;
				hello_el.textContent = greeting();
			}
			setTimeout(tick, 1000 - (Date.now() % 1000) + 5); // stay on the second boundary
		}
		tick();
	}

	function add_hero(wrapper) {
		if (!wrapper || wrapper.querySelector(".pui-desk-hero")) return;
		const nav = wrapper.querySelector(".desktop-navbar");
		const shortcut = frappe.utils.is_mac() ? "⌘K" : "Ctrl+K";
		const count = wrapper.querySelectorAll(
			".desktop-container > .icons-container > .icons > .desktop-icon:not(.add-new-icon)"
		).length;
		const hero = document.createElement("section");
		hero.className = "pui-desk-hero";
		hero.innerHTML = `
			<div class="pui-desk-hero-text">
				<div class="pui-desk-meta">
					<span class="pui-desk-date">${frappe.utils.icon("calendar", "sm")}<span class="pui-desk-date-text">${esc(today())}</span></span>
					<span class="pui-desk-clock" role="timer" aria-live="off">
						<span class="pui-clock-dot" aria-hidden="true"></span>
						<span class="pui-clock-time"></span>
						<span class="pui-clock-ampm"></span>
						${zone_label() ? `<span class="pui-clock-zone">${esc(zone_label())}</span>` : ""}
					</span>
				</div>
				<h1 class="pui-desk-hello"><span class="pui-desk-greet">${esc(greeting())}</span>, <span class="pui-desk-name">${esc(first_name())}</span></h1>
				<p class="pui-desk-sub">${esc(
					count ? __("{0} apps ready. Where do you want to go?", [count]) : __("Where do you want to go?")
				)}</p>
			</div>
			<button type="button" class="pui-desk-search" aria-label="${esc(__("Search"))}">
				<span class="pui-desk-search-ic">${frappe.utils.icon("search", "md")}</span>
				<span class="pui-desk-search-text">${esc(__("Search apps, documents, reports…"))}</span>
				<kbd>${esc(shortcut)}</kbd>
			</button>`;
		hero.querySelector(".pui-desk-search").addEventListener("click", () => {
			const native = wrapper.querySelector("#desktop-navbar-modal-search");
			if (native) native.click();
		});
		if (nav) nav.after(hero);
		else wrapper.prepend(hero);
		start_clock(hero);

		const home = document.createElement("section");
		home.className = "pui-home";
		home.innerHTML = `
			<div class="pui-today" aria-label="${esc(__("Today"))}"></div>
			<div class="pui-recent" hidden>
				<div class="pui-home-title">${frappe.utils.icon("history", "sm")}<span>${esc(__("Recently Opened"))}</span></div>
				<div class="pui-recent-list"></div>
			</div>`;
		hero.after(home);
		home.dataset.loadedAt = Date.now();
		load_home(home);
	}

	// ---------- Today strip ----------

	// Same short form as Frappe's number cards (e.g. 3.9 L, 452.5 K) so big amounts fit.
	function money(v, currency) {
		try {
			if (Math.abs(v) < 100000) return format_currency(v, currency);
			const parts = frappe.utils.shorten_number(v, frappe.sys_defaults.country, 5).split(" ");
			return format_currency(parseFloat(parts[0]), currency) + (parts[1] ? " " + parts[1] : "");
		} catch (e) {
			return String(v);
		}
	}
	function money_full(v, currency) {
		try {
			return format_currency(v, currency);
		} catch (e) {
			return String(v);
		}
	}

	function render_today(box, data) {
		const cards = (data && data.cards) || [];
		if (!cards.length) {
			box.remove();
			return;
		}
		box.innerHTML = cards
			.map(
				(c, i) => `
			<button type="button" class="pui-today-card" data-idx="${i}" style="--i:${i}"
				title="${esc(c.label + ": " + (c.is_currency ? money_full(c.value, data.currency) : c.value) + (data.company ? " · " + data.company : ""))}">
				<span class="pui-today-ic">${frappe.utils.icon(c.icon, "md")}</span>
				<span class="pui-today-body">
					<span class="pui-today-label">${esc(c.label)}</span>
					<span class="pui-today-value">${esc(c.is_currency ? money(c.value, data.currency) : format_number(c.value, null, 0))}</span>
					<span class="pui-today-caption">${esc(c.caption)}</span>
				</span>
			</button>`
			)
			.join("");
		box.querySelectorAll(".pui-today-card").forEach((el) => {
			const c = cards[+el.dataset.idx];
			el.addEventListener("click", () => {
				frappe.route_options = c.route_options || {};
				frappe.set_route("List", c.doctype);
			});
			if (premium_ui.count_up) premium_ui.count_up(el.querySelector(".pui-today-value"));
		});
	}

	// ---------- Recently Opened ----------
	const RECENT_MAX = 20;
	const recent_key = () => `pui_recent:${frappe.session.user}`;

	function read_recent() {
		try {
			return JSON.parse(localStorage.getItem(recent_key()) || "[]");
		} catch (e) {
			return [];
		}
	}

	function remember(frm) {
		try {
			if (!frm || !frm.doc || frm.is_new() || !frm.doctype || !frm.docname) return;
			if (frm.meta && frm.meta.istable) return;
			const list = read_recent().filter((r) => !(r.doctype === frm.doctype && r.name === frm.docname));
			list.unshift({ doctype: frm.doctype, name: frm.docname });
			localStorage.setItem(recent_key(), JSON.stringify(list.slice(0, RECENT_MAX)));
		} catch (e) {
			/* storage full or blocked: skip */
		}
	}

	function initials(dt) {
		return dt
			.split(/\s+/)
			.map((w) => w[0])
			.join("")
			.slice(0, 2)
			.toUpperCase();
	}

	function hue(str) {
		let h = 0;
		for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) % 360;
		return h;
	}

	function render_recent(box, items) {
		if (!items || !items.length) return;
		const list = box.querySelector(".pui-recent-list");
		list.innerHTML = items
			.map(
				(r, i) => `
			<a class="pui-recent-item" href="${esc(frappe.utils.get_form_link(r.doctype, r.name))}" style="--h:${hue(r.doctype)};--i:${i}"
				title="${esc(__(r.doctype) + ": " + r.name + (r.title ? " · " + r.title : ""))}">
				<span class="pui-recent-ic">${esc(initials(__(r.doctype)))}</span>
				<span class="pui-recent-text">
					<span class="pui-recent-name">${esc(r.title || r.name)}</span>
					<span class="pui-recent-meta">${esc(__(r.doctype))}${
						r.status
							? ` · <span class="pui-recent-status">${esc(__(r.status))}</span>`
							: r.title
							? " · " + esc(r.name)
							: ""
					}</span>
				</span>
			</a>`
			)
			.join("");
		box.hidden = false;
	}

	function load_home(home) {
		const today = home.querySelector(".pui-today");
		today.innerHTML = (premium_ui.skeleton ? premium_ui.skeleton("pui-skel-today", 4) : "");
		frappe
			.xcall("premium_ui.desk_home.get_today_stats")
			.then((d) => home.isConnected && render_today(today, d))
			.catch(() => today.remove());

		const stored = read_recent();
		if (stored.length) {
			frappe
				.xcall("premium_ui.desk_home.get_recent", { items: stored })
				.then((items) => home.isConnected && render_recent(home.querySelector(".pui-recent"), items))
				.catch(() => {});
		}
	}

	// ---- per-app colour, read from the icon itself ----
	const colour_cache = {};

	function from_image(img) {
		const key = img.currentSrc || img.src;
		if (key in colour_cache) return colour_cache[key];
		let best = null;
		try {
			const c = document.createElement("canvas");
			c.width = c.height = 12;
			const ctx = c.getContext("2d", { willReadFrequently: true });
			ctx.drawImage(img, 0, 0, 12, 12);
			const px = ctx.getImageData(0, 0, 12, 12).data;
			let score = -1;
			for (let i = 0; i < px.length; i += 4) {
				const [r, g, b, a] = [px[i], px[i + 1], px[i + 2], px[i + 3]];
				if (a < 200) continue;
				const max = Math.max(r, g, b);
				const sat = max - Math.min(r, g, b);
				if (sat > score) {
					score = sat;
					best = `rgb(${r}, ${g}, ${b})`;
				}
			}
			if (score < 40) best = null; // greyscale / white icon: keep theme colour
		} catch (e) {
			best = null;
		}
		colour_cache[key] = best;
		return best;
	}

	function tint(icon) {
		if (icon.style.getPropertyValue("--tile-c")) return;
		const box = icon.querySelector(":scope > .icon-container");
		if (!box) return;
		let colour = null;
		const img = box.querySelector("img");
		if (img) {
			if (!img.complete || !img.naturalWidth) {
				img.addEventListener("load", () => tint(icon), { once: true });
				return;
			}
			colour = from_image(img);
		} else {
			const bg = getComputedStyle(box).backgroundColor;
			if (bg && !/rgba?\(\s*0,\s*0,\s*0,\s*0\s*\)|transparent/.test(bg)) colour = bg;
		}
		if (colour) icon.style.setProperty("--tile-c", colour);
	}

	function enhance() {
		if (!premium_ui.feature("modern_desktop")) {
			document.querySelectorAll(".pui-desk-hero, .pui-home").forEach((el) => el.remove());
			return;
		}
		const page = document.getElementById("page-desktop");
		if (!page) return;
		const wrapper = page.querySelector(".desktop-wrapper");
		add_hero(wrapper);
		page.querySelectorAll(".desktop-container > .icons-container > .icons > .desktop-icon").forEach(tint);
	}

	premium_ui.enhance_desktop = enhance;

	if (!(premium_ui.is_active && premium_ui.is_active())) return;
	$(document).on("form-load form-refresh", (e, frm) => remember(frm));
	// Frappe fires this every time the Desktop page is (re)built.
	$(document).on("desktop_screen", () => setTimeout(enhance, 0));
	$(document).on("pui-theme-applied", () => setTimeout(enhance, 0));
	frappe.router &&
		frappe.router.on("change", () => {
			if (frappe.get_route()[0]) return;
			setTimeout(() => {
				enhance();
				// coming back to the Desktop: refresh the numbers and recent list
				const home = document.querySelector("#page-desktop .pui-home");
				if (home && home.dataset.loadedAt && Date.now() - home.dataset.loadedAt > 30000) {
					home.dataset.loadedAt = Date.now();
					home.querySelector(".pui-today") || home.prepend(Object.assign(document.createElement("div"), { className: "pui-today" }));
					load_home(home);
				}
			}, 50);
		});
	$(() => setTimeout(enhance, 300));
})();
