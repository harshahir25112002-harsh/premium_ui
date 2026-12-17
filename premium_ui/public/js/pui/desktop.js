// Premium UI: modern Desktop (home page).
// Adds a greeting header (date + greeting) above Frappe's own app grid and tints every app card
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

	// keep the greeting and date right if the page stays open past midnight / noon
	function start_refresh(hero) {
		const date_el = hero.querySelector(".pui-desk-date-text");
		const hello_el = hero.querySelector(".pui-desk-greet");
		const tick = () => {
			if (!hero.isConnected) return; // Desktop rebuilt or left: stop
			date_el.textContent = today();
			hello_el.textContent = greeting();
			setTimeout(tick, 60000);
		};
		setTimeout(tick, 60000);
	}

	function add_hero(wrapper) {
		if (!wrapper || wrapper.querySelector(".pui-desk-hero")) return;
		const nav = wrapper.querySelector(".desktop-navbar");
		const hero = document.createElement("section");
		hero.className = "pui-desk-hero";
		hero.innerHTML = `
			<div class="pui-desk-hero-text">
				<div class="pui-desk-meta">
					<span class="pui-desk-date">${frappe.utils.icon("calendar", "sm")}<span class="pui-desk-date-text">${esc(today())}</span></span>
				</div>
				<h1 class="pui-desk-hello"><span class="pui-desk-greet">${esc(greeting())}</span>, <span class="pui-desk-name">${esc(first_name())}</span></h1>
			</div>`;
		if (nav) nav.after(hero);
		else wrapper.prepend(hero);
		start_refresh(hero);

		const home = document.createElement("section");
		home.className = "pui-home";
		home.innerHTML = `
			<div class="pui-recent" hidden>
				<div class="pui-home-title">${frappe.utils.icon("history", "sm")}<span>${esc(__("Recently Opened"))}</span></div>
				<div class="pui-recent-list"></div>
			</div>`;
		// Recently Opened: a panel on the right of wide screens (no page scrolling needed),
		// at the bottom of the page on narrower ones (CSS decides)
		wrapper.append(home);
		home.dataset.loadedAt = Date.now();
		load_home(home);
	}

	// ---------- Recently Opened ----------
	const RECENT_MAX = 20; // remembered (spares for documents deleted later)
	const RECENT_SHOW = 10; // shown: the last 10 opened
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
			.slice(0, RECENT_SHOW)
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
		const wrapper = box.closest(".desktop-wrapper");
		if (wrapper) wrapper.classList.add("pui-has-recent");
	}

	let last_items = null; // shown at once when the Desktop is redrawn (after Edit Layout)
	function load_home(home) {
		if (last_items) render_recent(home.querySelector(".pui-recent"), last_items);
		const stored = read_recent();
		if (stored.length) {
			frappe
				.xcall("premium_ui.desk_home.get_recent", { items: stored })
				.then((items) => {
					last_items = items;
					if (home.isConnected) render_recent(home.querySelector(".pui-recent"), items);
				})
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

	// The Desktop's own avatar menu (Frappe hides the navbar there): the same two entries
	// the sidebar user menu has. Frappe fires "desktop_screen" just before it builds this
	// menu and offers add_menu_item() for exactly this. Theme: administrators only;
	// notes: anyone allowed to keep notes.
	function avatar_items() {
		if (!(premium_ui.is_active && premium_ui.is_active())) return [];
		const items = [];
		if (frappe.user.has_role("System Manager")) {
			items.push({ icon: "palette", label: __("Premium Theme"), onClick: () => premium_ui.open_theme_switcher() });
		}
		if (premium_ui.can_use_notes && premium_ui.can_use_notes()) {
			items.push({ icon: "sticky-note", label: __("My Notes"), onClick: () => premium_ui.open_notes() });
		}
		return items;
	}
	function add_avatar_items(desktop) {
		if (!desktop || typeof desktop.add_menu_item !== "function") return;
		avatar_items().forEach((item) => desktop.add_menu_item(item));
	}
	// Frappe 16.0 to 16.3 have no add_menu_item(): their Desktop builds the avatar menu in one
	// frappe.ui.create_menu() call. Add our entries to that call only (the menu on
	// .desktop-avatar); entries already there (newer versions) are never added twice.
	// The same call also drops Frappe's "Frappe Support" entry while Premium UI is on.
	(function () {
		const create = frappe.ui && frappe.ui.create_menu;
		if (typeof create !== "function" || create.__pui) return;
		const wrapped = function (opts) {
			try {
				if (opts && Array.isArray(opts.menu_items) && opts.parent && $(opts.parent).is(".desktop-avatar")) {
					// with Premium UI on, the avatar menu has no "Frappe Support" link
					const own = premium_ui.is_active && premium_ui.is_active()
						? opts.menu_items.filter((m) => !(m && m.label === "Frappe Support"))
						: opts.menu_items;
					const have = new Set(own.map((m) => m && m.label));
					const extra = avatar_items().filter((i) => !have.has(i.label));
					if (extra.length || own.length !== opts.menu_items.length)
						arguments[0] = Object.assign({}, opts, { menu_items: [...own, ...extra] });
				}
			} catch (e) {
				/* never block Frappe's menu */
			}
			return create.apply(this, arguments);
		};
		wrapped.__pui = true;
		frappe.ui.create_menu = wrapped;
	})();

	// Frappe 16.0 to 16.3 do not fire "desktop_screen": try for a few seconds until the
	// Desktop is drawn (enhance() does nothing twice, so later versions lose nothing).
	function ensure() {
		if (frappe.get_route && frappe.get_route()[0]) return;
		let tries = 0;
		const tick = () => {
			if (!premium_ui.feature("modern_desktop")) return;
			enhance();
			if (!document.querySelector("#page-desktop .pui-desk-hero") && tries++ < 20) setTimeout(tick, 200);
		};
		tick();
	}

	if (!(premium_ui.is_active && premium_ui.is_active())) return;
	$(document).on("form-load form-refresh", (e, frm) => remember(frm));
	// Frappe fires this every time the Desktop page is (re)built.
	$(document).on("desktop_screen", (e, data) => {
		add_avatar_items(data && data.desktop);
		setTimeout(enhance, 0);
	});
	$(document).on("pui-theme-applied", () => setTimeout(enhance, 0));
	frappe.router &&
		frappe.router.on("change", () => {
			if (frappe.get_route()[0]) return;
			setTimeout(() => {
				ensure();
				// coming back to the Desktop: refresh the recent list
				const home = document.querySelector("#page-desktop .pui-home");
				if (home && home.dataset.loadedAt && Date.now() - home.dataset.loadedAt > 30000) {
					home.dataset.loadedAt = Date.now();
					load_home(home);
				}
			}, 50);
		});
	$(() => setTimeout(ensure, 300));
})();
