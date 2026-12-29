// Premium UI: modern sidebar extras.
// - a highlight pill that slides to the active sidebar item
// - a Quick Actions button that pops out admin-defined shortcuts
// Frappe's own sidebar (items, links, collapse via Ctrl+/) is left untouched;
// we only add elements next to it and remove them when the feature is off.

frappe.provide("premium_ui");

(function () {
	const esc = (s) => frappe.utils.escape_html(String(s == null ? "" : s));
	let raf = 0;

	// ---------- sliding active pill ----------
	function update_pill() {
		raf = 0;
		const box = document.querySelector(".body-sidebar .sidebar-items");
		if (!box) return;
		let pill = box.querySelector(":scope > .pui-nav-pill");
		if (!premium_ui.feature("modern_sidebar")) {
			if (pill) pill.remove();
			box.classList.remove("pui-has-pill");
			return;
		}
		const fresh = !pill;
		if (fresh) {
			pill = document.createElement("div");
			pill.className = "pui-nav-pill";
			pill.setAttribute("aria-hidden", "true");
			box.prepend(pill);
		}
		const active = box.querySelector(".standard-sidebar-item.active-sidebar");
		if (!active || !active.offsetParent) {
			pill.style.opacity = "0";
			box.classList.remove("pui-has-pill");
			return;
		}
		const br = box.getBoundingClientRect();
		const ar = active.getBoundingClientRect();
		if (fresh) pill.style.transition = "none";
		pill.style.transform = `translate(${ar.left - br.left}px, ${ar.top - br.top}px)`;
		pill.style.width = ar.width + "px";
		pill.style.height = ar.height + "px";
		pill.style.opacity = "1";
		box.classList.add("pui-has-pill");
		if (fresh) {
			void pill.offsetWidth;
			pill.style.transition = "";
		}
	}
	const schedule = () => {
		if (!raf) raf = requestAnimationFrame(update_pill);
	};

	// ---------- quick actions ----------
	function actions() {
		const s = premium_ui.get_state && premium_ui.get_state();
		return premium_ui.feature("quick_actions") && s && Array.isArray(s.quick_actions) ? s.quick_actions : [];
	}

	function close_pop() {
		$(".pui-qa-pop").remove();
		$(".pui-qa-btn").attr("aria-expanded", "false");
	}

	function run(a) {
		close_pop();
		if (a.type === "New Document") frappe.new_doc(a.doctype);
		else if (a.type === "Open List") frappe.set_route("List", a.doctype);
		else if (a.route) frappe.set_route(a.route.replace(/^\/(desk|app)\/?/, ""));
	}

	function open_pop(btn) {
		if ($(".pui-qa-pop").length) return close_pop();
		const list = actions();
		const tiles = list.length
			? list
					.map(
						(a, i) => `
				<button type="button" class="pui-qa-item" data-idx="${i}" data-color="${esc(a.color)}" style="--i:${i}">
					<span class="pui-qa-item-ic">${frappe.utils.icon(a.icon || "zap", "sm")}</span>
					<span class="pui-qa-item-label">${esc(__(a.label))}</span>
				</button>`
					)
					.join("")
			: `<div class="pui-qa-empty">${esc(__("No quick actions yet."))}</div>`;
		const admin = frappe.user.has_role("System Manager")
			? `<a class="pui-qa-edit" href="/desk/premium-ui-settings">${esc(__("Edit actions"))}</a>`
			: "";
		const $pop = $(`
			<div class="pui-qa-pop" role="menu">
				<div class="pui-qa-head"><span>${frappe.utils.icon("zap", "sm")} ${esc(__("Quick Actions"))}</span>${admin}</div>
				<div class="pui-qa-grid">${tiles}</div>
			</div>`).appendTo(document.body);

		const r = btn.getBoundingClientRect();
		const rtl = frappe.utils.is_rtl();
		const pop = $pop[0];
		// opens beside the button: downwards from a top button, upwards from a bottom one
		const want = btn.classList.contains("pui-qa-top") ? r.top : r.bottom - pop.offsetHeight;
		const top = Math.max(12, Math.min(want, window.innerHeight - pop.offsetHeight - 12));
		pop.style.top = top + "px";
		if (rtl) pop.style.right = window.innerWidth - r.left + 12 + "px";
		else pop.style.left = Math.min(r.right + 12, window.innerWidth - pop.offsetWidth - 12) + "px";

		$pop.on("click", ".pui-qa-item", function () {
			run(list[+this.dataset.idx]);
		});
		$pop.on("click", ".pui-qa-edit", close_pop);
		$(btn).attr("aria-expanded", "true");
		const first = pop.querySelector(".pui-qa-item");
		if (first) first.focus({ preventScroll: true });
	}

	// The button sits at the top, right under Search / Notification (falls back to the
	// sidebar bottom on a Frappe build without that block).
	function ensure_button() {
		const top = document.querySelector(".body-sidebar .standard-items-sections");
		const bottom = document.querySelector(".body-sidebar .body-sidebar-bottom");
		const host = top || bottom;
		if (!host) return;
		let btn = document.querySelector(".body-sidebar .pui-qa-btn");
		const want = actions().length > 0;
		if (!want) {
			if (btn) btn.remove();
			close_pop();
			return;
		}
		if (btn) return;
		btn = document.createElement("button");
		btn.type = "button";
		btn.className = "pui-qa-btn";
		btn.setAttribute("aria-haspopup", "menu");
		btn.setAttribute("aria-expanded", "false");
		btn.title = __("Quick Actions");
		btn.innerHTML = `<span class="pui-qa-ic">${frappe.utils.icon("zap", "sm")}</span><span class="pui-qa-label">${esc(
			__("Quick Actions")
		)}</span>`;
		btn.addEventListener("click", (e) => {
			e.stopPropagation();
			open_pop(btn);
		});
		if (top) {
			btn.classList.add("pui-qa-top");
			top.append(btn);
		} else {
			bottom.prepend(btn);
		}
	}

	premium_ui.open_quick_actions = function () {
		const btn = document.querySelector(".pui-qa-btn");
		if (btn) open_pop(btn);
	};

	// ---------- wiring ----------
	function init() {
		const sb = document.querySelector(".body-sidebar");
		if (!sb) return setTimeout(init, 300);
		new MutationObserver(schedule).observe(sb, {
			subtree: true,
			childList: true,
			attributes: true,
			attributeFilter: ["class"],
		});
		sb.addEventListener("transitionend", (e) => {
			if (e.target === sb) schedule();
		});
		$(document).on("sidebar-expand", () => {
			schedule();
			setTimeout(schedule, 320);
		});
		$(document).on("pui-theme-applied", () => {
			ensure_button();
			schedule();
		});
		window.addEventListener("resize", schedule);
		frappe.router && frappe.router.on("change", () => {
			close_pop();
			schedule();
		});
		document.addEventListener("click", (e) => {
			if (!e.target.closest(".pui-qa-pop, .pui-qa-btn")) close_pop();
		});
		document.addEventListener("keydown", (e) => {
			if (e.key === "Escape" && $(".pui-qa-pop").length) close_pop();
		});
		ensure_button();
		schedule();
	}

	if (premium_ui.is_active && premium_ui.is_active()) $(init);
})();

// Edit Sidebar mode: Frappe's row menu is attached to <body>, so the row loses :hover (and
// its drag / three dots buttons) as soon as the mouse moves onto the menu. Mark the row
// while its menu is open, and close the menu once the mouse rests on another row, so only
// one row is ever active.
(function () {
	const DELAY = 250; // long enough to cross the gap between the three dots and the menu
	let timer = null;
	const cancel = () => {
		clearTimeout(timer);
		timer = null;
	};
	const unmark = () => {
		cancel();
		$(".body-sidebar .pui-menu-open").removeClass("pui-menu-open");
	};
	const sync = (e) => {
		const btn = e.target.closest && e.target.closest(".body-sidebar .edit-menu");
		// after Frappe's own handlers have opened or closed the menu
		setTimeout(() => {
			unmark();
			if (btn && $(".context-menu:visible").length) {
				$(btn).closest(".standard-sidebar-item").addClass("pui-menu-open");
			}
		}, 0);
	};
	document.addEventListener("click", sync, true);
	document.addEventListener("keydown", (e) => e.key === "Escape" && sync(e), true);
	document.addEventListener("mouseover", (e) => {
		const open = document.querySelector(".body-sidebar .pui-menu-open");
		if (!open) return;
		const row = e.target.closest && e.target.closest(".body-sidebar .standard-sidebar-item");
		if (!row || row === open) return cancel(); // on the menu, its own row or elsewhere
		if (timer) return;
		timer = setTimeout(() => {
			(frappe.visible_menus || []).forEach((menu) => menu.hide());
			unmark();
		}, DELAY);
	});
})();

// Loading the desk home (/desk): Frappe first draws the last used sidebar (e.g. Stock) and
// hides it a moment later, once the desktop page is up. Keep it out of sight until then.
(function () {
	if (!/^\/(desk|app)\/?$/.test(window.location.pathname)) return;
	const cls = "pui-booting-home";
	const root = document.documentElement;
	const done = () => root.classList.remove(cls);
	root.classList.add(cls);
	$(document).one("page-change", () => setTimeout(done, 0));
	setTimeout(done, 10000); // never leave it hidden if the page fails to load
})();
