// Premium UI: tidy the two user menus (sidebar app menu and Desktop avatar menu).
//
// - Only System Managers see Help and Reload (sidebar), About and Reset Desktop Layout (avatar).
// - Logout is always the last entry, for every user (apps that add rows through Navbar
//   Settings used to land after it).
// - Frappe Support is not offered while Premium UI is on.
//
// Frappe changed how these menus are built during v16, so each way is handled:
//   16.0 - 16.49: sidebar  -> SidebarHeader.dropdown_items (setup_app_switcher / populate)
//                 avatar   -> frappe.ui.create_menu() on .desktop-avatar (see desktop.js)
//   16.50+      : sidebar  -> SidebarHeader.system_items() (no Logout row there)
//                 avatar   -> new frappe.ui.Dropdown({ trigger: .desktop-avatar })
// Nothing changes while Premium UI is off (safe mode) and a failure never blocks a menu.

frappe.provide("premium_ui");

(function () {
	const on = () => !!(premium_ui.is_active && premium_ui.is_active());
	const is_admin = () => frappe.session.user === "Administrator" || frappe.user.has_role("System Manager");

	const key = (m) => (m && (m.name || m.label || "")).toString().trim().toLowerCase();
	const is_logout = (m) => key(m) === "logout" || (m && m.label === __("Logout"));
	const is_rule = (m) => !!(m && m.is_divider);

	function tidy(items, admin_only, opts = {}) {
		if (!Array.isArray(items) || !on()) return items;
		// match the English name and the translated one (newer Frappe translates labels first)
		const names = [...(is_admin() ? [] : admin_only), "Frappe Support"];
		const hide = new Set(names.flatMap((n) => [n.toLowerCase(), String(__(n)).toLowerCase()]));
		let list = items.filter((m) => !(m && (hide.has(key(m)) || hide.has(String(m.label || "").toLowerCase()))));
		const at = list.findIndex(is_logout);
		const logout = at >= 0 ? list[at] : null;
		if (logout) {
			// Logout leaves with the rule that sat above it; one rule goes back above it at the end
			list = list.filter((m, i) => i !== at && !(is_rule(m) && i === at - 1) && !is_logout(m));
			// no rule left dangling at the end or doubled up
			while (list.length && is_rule(list[list.length - 1])) list.pop();
			list = list.filter((m, i) => !(is_rule(m) && is_rule(list[i - 1])));
			if (opts.divider) list.push({ is_divider: true });
			list.push(logout);
		}
		return list;
	}
	premium_ui.tidy_avatar_menu = (items) => tidy(items, ["About", "Reset Desktop Layout"]);
	premium_ui.tidy_sidebar_menu = (items) => tidy(items, ["Help", "Reload"], { divider: true });

	// ---- sidebar app menu ----
	function patch_sidebar() {
		const proto = frappe.ui.SidebarHeader && frappe.ui.SidebarHeader.prototype;
		if (!proto || proto.__pui_menus) return;
		proto.__pui_menus = true;
		// 16.0 - 16.49: the same dropdown_items array feeds setup_app_switcher() (the menu
		// that opens) and populate_dropdown_menu(); tidy it in place before either runs, so
		// every holder of the array sees the result
		const tidy_in_place = (header) => {
			try {
				const items = header.dropdown_items;
				if (!Array.isArray(items) || items.__pui_tidy) return;
				const tidied = premium_ui.tidy_sidebar_menu(items);
				if (tidied !== items) items.splice(0, items.length, ...tidied);
				items.__pui_tidy = true;
			} catch (e) {
				/* keep Frappe's menu */
			}
		};
		["setup_app_switcher", "populate_dropdown_menu"].forEach((method) => {
			const original = proto[method];
			if (typeof original !== "function") return;
			proto[method] = function () {
				tidy_in_place(this);
				return original.apply(this, arguments);
			};
		});
		// 16.50+
		if (typeof proto.system_items === "function") {
			const system_items = proto.system_items;
			proto.system_items = function () {
				const items = system_items.apply(this, arguments);
				try {
					return premium_ui.tidy_sidebar_menu(items);
				} catch (e) {
					return items;
				}
			};
		}
	}

	// ---- Desktop avatar menu on 16.50+ (frappe.ui.Dropdown) ----
	function patch_dropdown() {
		const Base = frappe.ui.Dropdown;
		if (typeof Base !== "function" || Base.__pui) return;
		const avatar = (opts) => opts && opts.trigger && $(opts.trigger).is(".desktop-avatar");
		const fix = (options) => {
			if (typeof options === "function") return (...a) => Promise.resolve(options(...a)).then(premium_ui.tidy_avatar_menu);
			return premium_ui.tidy_avatar_menu(options);
		};
		const Wrapped = class extends Base {
			constructor(opts = {}) {
				try {
					if (avatar(opts)) opts = Object.assign({}, opts, { options: fix(opts.options) });
				} catch (e) {
					/* keep Frappe's menu */
				}
				super(opts);
			}
		};
		Wrapped.__pui = true;
		frappe.ui.Dropdown = Wrapped;
	}

	patch_sidebar();
	patch_dropdown();
})();
