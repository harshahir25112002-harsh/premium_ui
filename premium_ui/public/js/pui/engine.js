// Premium UI theme engine.
// Applies a theme by overriding Frappe's own CSS variables on <html>.
// Everything is scoped under html[data-pui-on]; removing that attribute
// (kill switch, safe mode or uninstall) brings back stock Frappe instantly.

frappe.provide("premium_ui");

(function () {
	const root = document.documentElement;
	const STYLE_ID = "pui-theme-style";
	const ATTRS = ["data-pui-on", "data-pui-theme", "data-pui-btn", "data-pui-form", "data-pui-list", "data-pui-density", "data-pui-mode", "data-pui-effect", "data-pui-sidebar", "data-pui-motion", "data-pui-desktop", "data-pui-skeletons", "data-pui-workspace"];

	const FRAPPE_LIGHT_TEXT = { text: "#383838", heading: "#171717", muted: "#7c7c7c" };

	function in_safe_mode() {
		try {
			const p = new URLSearchParams(window.location.search).get("pui_safe");
			if (p === "1") sessionStorage.setItem("pui_safe", "1");
			if (p === "0") sessionStorage.removeItem("pui_safe");
			return sessionStorage.getItem("pui_safe") === "1";
		} catch (e) {
			return false;
		}
	}

	const decl = (vars) =>
		Object.entries(vars || {})
			.map(([k, v]) => `${k}:${v};`)
			.join("");

	const mix = (a, pct, b) => `color-mix(in srgb, ${a} ${pct}%, ${b})`;

	function build_css(theme) {
		const mode = theme.mode;
		const on_mode = `html[data-pui-on][data-theme="${mode}"]`;
		let css = "";

		// Accent: works in light and dark
		css += `html[data-pui-on]{${decl(theme.accent)}}`;

		// Palette: only while Frappe is in the theme's base mode
		if (Object.keys(theme.palette || {}).length) {
			const derived = {
				"--fg-hover-color": mix("var(--text-color)", 6, "var(--fg-color)"),
				"--subtle-accent": mix("var(--text-color)", 4, "var(--fg-color)"),
				"--btn-default-hover-bg": mix("var(--text-color)", 10, "var(--control-bg)"),
				"--btn-ghost-hover-bg": mix("var(--text-color)", 8, "var(--fg-color)"),
				"--sidebar-hover-color": mix("var(--text-color)", 7, "var(--surface-menu-bar)"),
				"--sidebar-active-color": theme.has_primary
					? mix("var(--primary)", 12, "var(--surface-menu-bar)")
					: "var(--fg-color)",
			};
			css += `${on_mode}{${decl(theme.palette)}${decl(derived)}}`;
		}

		// Dark/coloured sidebar: scoped variables so only the sidebar changes
		const sb = theme.sidebar;
		if (sb && sb.text) {
			const t = sb.text;
			const sidebar_vars = {
				"--ink-gray-4": mix(t, 50, "var(--surface-menu-bar)"),
				"--ink-gray-5": mix(t, 62, "var(--surface-menu-bar)"),
				"--ink-gray-6": mix(t, 78, "var(--surface-menu-bar)"),
				"--ink-gray-7": t,
				"--ink-gray-8": t,
				"--ink-gray-9": t,
				"--text-color": t,
				"--heading-color": t,
				"--text-muted": mix(t, 70, "var(--surface-menu-bar)"),
				"--icon-stroke": t,
				"--sidebar-hover-color": mix(t, 12, "transparent"),
				"--sidebar-active-color": mix(t, 20, "transparent"),
				"--surface-gray-3": mix(t, 16, "transparent"),
				"--control-bg": mix(t, 10, "transparent"),
				"--sidebar-border-color": mix(t, 12, "transparent"),
				"--border-color": mix(t, 14, "transparent"),
				// coloured sidebars: active item uses the sidebar's own text colour
				"--pui-sb-active": t,
				"--pui-sb-pill": mix(t, 16, "transparent"),
			};
			const txt = sb.reset_text || FRAPPE_LIGHT_TEXT.text;
			const head = sb.reset_heading || FRAPPE_LIGHT_TEXT.heading;
			const muted = sb.reset_muted || FRAPPE_LIGHT_TEXT.muted;
			const reset_vars = {
				"--ink-gray-4": muted,
				"--ink-gray-5": muted,
				"--ink-gray-6": muted,
				"--ink-gray-7": txt,
				"--ink-gray-8": txt,
				"--ink-gray-9": head,
				"--text-color": txt,
				"--heading-color": head,
				"--text-muted": muted,
				"--icon-stroke": txt,
				"--sidebar-hover-color": mix(txt, 7, "transparent"),
				"--control-bg": sb.reset_control || "var(--gray-100)",
			};
			css += `${on_mode} .body-sidebar{${decl(sidebar_vars)}color:${t};}`;
			css += `${on_mode} .body-sidebar :is(.sidebar-header-menu,.dropdown-menu,.popover,.awesomplete>ul){${decl(reset_vars)}}`;
		}

		if (theme.custom_css) css += `\n/* custom css: ${theme.name} */\n${theme.custom_css}`;
		return css;
	}

	function slug(s) {
		return String(s || "")
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, "-")
			.replace(/(^-|-$)/g, "");
	}

	function clear() {
		ATTRS.forEach((a) => root.removeAttribute(a));
		const el = document.getElementById(STYLE_ID);
		if (el) el.remove();
	}

	function apply_theme(theme, density, features) {
		features = features || { buttons: true, forms: true };
		try {
			if (!theme) return clear();
			let el = document.getElementById(STYLE_ID);
			if (!el) {
				el = document.createElement("style");
				el.id = STYLE_ID;
				document.head.appendChild(el);
			}
			el.textContent = build_css(theme);
			root.setAttribute("data-pui-on", "");
			root.setAttribute("data-pui-theme", slug(theme.name));
			root.setAttribute("data-pui-mode", theme.mode);
			// Only restyle buttons when the theme defines a primary colour or a non-default style
			if (features.buttons && (theme.has_primary || theme.button_style !== "Solid")) {
				root.setAttribute("data-pui-btn", slug(theme.button_style));
			} else {
				root.removeAttribute("data-pui-btn");
			}
			if (features.forms && theme.form_style && theme.form_style !== "Classic") {
				root.setAttribute("data-pui-form", slug(theme.form_style));
			} else {
				root.removeAttribute("data-pui-form");
			}
			if (features.advanced_list) root.setAttribute("data-pui-list", "");
			else root.removeAttribute("data-pui-list");
			root.setAttribute("data-pui-density", slug(density || "Comfortable"));
			if (theme.effect === "glass") root.setAttribute("data-pui-effect", "glass");
			else root.removeAttribute("data-pui-effect");
			if (features.modern_sidebar) root.setAttribute("data-pui-sidebar", "modern");
			else root.removeAttribute("data-pui-sidebar");
			if (features.modern_workspace) root.setAttribute("data-pui-workspace", "");
			else root.removeAttribute("data-pui-workspace");
			if (features.skeletons) root.setAttribute("data-pui-skeletons", "");
			else root.removeAttribute("data-pui-skeletons");
			if (features.modern_desktop) root.setAttribute("data-pui-desktop", "");
			else root.removeAttribute("data-pui-desktop");
			if (features.motion) root.setAttribute("data-pui-motion", "");
			else root.removeAttribute("data-pui-motion");
			$(document).trigger("pui-theme-applied");
		} catch (e) {
			console.error("Premium UI: could not apply theme, falling back to Frappe default", e);
			clear();
		}
	}

	// Switch Frappe's own Light/Dark mode. persist=false is used for previews.
	function set_frappe_mode(mode, persist) {
		const current = frappe.ui.get_current_theme ? frappe.ui.get_current_theme() : root.getAttribute("data-theme");
		if (current === mode && root.getAttribute("data-theme-mode") !== "automatic") return;
		root.setAttribute("data-theme-mode", mode);
		if (frappe.ui.set_theme) frappe.ui.set_theme();
		else root.setAttribute("data-theme", mode);
		if (persist) {
			frappe.xcall("frappe.core.doctype.user.user.switch_theme", {
				theme: mode === "dark" ? "Dark" : "Light",
			});
		}
	}

	const state = { active: false, current: null };

	premium_ui.is_active = () => state.active;
	// Feature check used by menu items and enhancements; false when off, in safe mode or disabled.
	premium_ui.feature = (name) =>
		!!(state.active && state.current && state.current.features && state.current.features[name]);
	premium_ui.get_state = () => state.current;
	premium_ui._build_css = build_css;
	premium_ui._set_frappe_mode = set_frappe_mode;

	premium_ui.apply_state = function (s) {
		state.current = s;
		apply_theme(s && s.theme, s && s.density, s && s.features);
		remember_for_login(s && s.theme);
	};

	// The login page (same site, before sign-in) uses the last theme applied here, so a
	// theme change shows up there too. Only colours are kept; previews are not saved.
	function remember_for_login(theme) {
		try {
			const acc = (theme && theme.accent) || {};
			const ok = (c) => typeof c === "string" && /^#[0-9a-f]{3,8}$/i.test(c);
			if (ok(acc["--pui-primary"])) {
				const a = ok(acc["--pui-accent"]) ? acc["--pui-accent"] : acc["--pui-primary"];
				localStorage.setItem("pui_login_theme", JSON.stringify({ p: acc["--pui-primary"], a, on: acc["--pui-on-primary"] || "" }));
			} else {
				localStorage.removeItem("pui_login_theme");
			}
		} catch (e) {
			/* storage may be blocked */
		}
	}

	premium_ui.preview = function (theme, density) {
		apply_theme(theme, density, state.current && state.current.features);
		if (theme && theme.mode) set_frappe_mode(theme.mode, false);
	};

	premium_ui.restore = function (snapshot) {
		if (snapshot) {
			root.setAttribute("data-theme-mode", snapshot.mode_attr);
			root.setAttribute("data-theme", snapshot.theme_attr);
		}
		premium_ui.apply_state(state.current);
	};

	premium_ui.snapshot = () => ({
		mode_attr: root.getAttribute("data-theme-mode"),
		theme_attr: root.getAttribute("data-theme"),
	});

	// ---- boot ----
	const boot = frappe.boot && frappe.boot.premium_ui;
	if (!boot || !boot.enabled || in_safe_mode()) {
		clear();
		if (boot && boot.enabled) console.info("Premium UI: safe mode is on (?pui_safe=0 to leave).");
		return;
	}
	state.active = true;
	premium_ui.apply_state(boot);
	// When the admin locks a theme, show its base mode (visual only, user's setting is untouched).
	if (boot.locked && boot.theme) set_frappe_mode(boot.theme.mode, false);
})();
