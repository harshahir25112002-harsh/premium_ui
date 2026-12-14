// Premium UI theme switcher dialog (user menu → Premium Theme).

frappe.provide("premium_ui");

(function () {
	const esc = (s) => frappe.utils.escape_html(String(s == null ? "" : s));
	const DENSITIES = ["Comfortable", "Compact", "Spacious"];

	function card_html(t, selected) {
		const s = t.swatch || {};
		const dark = t.mode === "dark";
		const bg = s.bg || (dark ? "#1c1c1c" : "#f6f6f6");
		const surface = s.surface || (dark ? "#232323" : "#ffffff");
		const sidebar = s.sidebar || (dark ? "#171717" : "#f8f8f8");
		const primary = s.primary || (dark ? "#d4d4d4" : "#171717");
		const accent = s.accent || primary;
		const text = s.text || (dark ? "#e5e5e5" : "#383838");
		const btn_bg =
			t.button_style === "Gradient"
				? `linear-gradient(135deg, ${primary}, ${accent})`
				: t.button_style === "Soft" || t.button_style === "Outline"
				? "transparent"
				: primary;
		const btn_border = t.button_style === "Outline" || t.button_style === "Soft" ? primary : "transparent";
		return `
			<button type="button" class="pui-theme-card ${selected ? "selected" : ""}" data-theme="${esc(t.name)}"
				aria-pressed="${selected ? "true" : "false"}">
				<div class="pui-theme-preview" style="background:${esc(bg)}">
					<div class="pui-pv-sidebar" style="background:${esc(sidebar)}">
						<i style="background:${esc(primary)}"></i><i></i><i></i>
					</div>
					<div class="pui-pv-main">
						<div class="pui-pv-card" style="background:${esc(surface)}">
							<span class="pui-pv-line" style="background:${esc(text)}"></span>
							<span class="pui-pv-line short" style="background:${esc(text)}"></span>
							<span class="pui-pv-btn" style="background:${esc(btn_bg)};border-color:${esc(btn_border)}"></span>
						</div>
					</div>
				</div>
				<div class="pui-theme-meta">
					<span class="pui-theme-name">${esc(__(t.label))}</span>
					<span class="pui-theme-tags">
						<span class="pui-tag">${t.mode === "dark" ? __("Dark") : __("Light")}</span>
						<span class="pui-tag">${esc(__(t.button_style))}</span>
						${t.form_style && t.form_style !== "Classic" ? `<span class="pui-tag">${esc(__(t.form_style))}</span>` : ""}
					</span>
				</div>
				<span class="pui-check">${frappe.utils.icon("check", "xs")}</span>
			</button>`;
	}

	premium_ui.open_theme_switcher = async function () {
		if (!premium_ui.is_active()) {
			frappe.msgprint(__("Premium UI is turned off (or safe mode is on in this tab)."));
			return;
		}
		const data = await frappe.xcall("premium_ui.api.get_switcher_data");
		const snapshot = premium_ui.snapshot();
		const current_name = data.theme && data.theme.name;
		let chosen = current_name;
		let density = data.density || "Comfortable";
		let saved = false;
		const can_choose = data.allow_user_theme || data.is_admin;

		const d = new frappe.ui.Dialog({
			title: __("Premium Theme"),
			size: "extra-large",
			fields: [{ fieldtype: "HTML", fieldname: "body" }],
			primary_action_label: __("Apply"),
			async primary_action() {
				try {
					const make_default = d.$wrapper.find(".pui-make-default").is(":checked");
					const lock = d.$wrapper.find(".pui-lock").is(":checked");
					let state;
					if (data.is_admin && (make_default || lock !== !!data.locked)) {
						state = await frappe.xcall("premium_ui.api.set_global_default", {
							theme: make_default ? chosen : data.default_theme,
							lock: lock ? 1 : 0,
						});
					}
					const may_pick_theme = can_choose && !(data.locked && !data.is_admin);
					state = await frappe.xcall("premium_ui.api.save_preference", {
						theme: may_pick_theme ? chosen : null,
						density,
					});
					saved = true;
					if (state) premium_ui.apply_state(state);
					const theme = state && state.theme;
					if (theme) premium_ui._set_frappe_mode(theme.mode, true);
					d.hide();
					frappe.show_alert({ message: __("Theme applied"), indicator: "green" });
				} catch (e) {
					console.error(e);
				}
			},
		});

		const themes_html = data.themes.map((t) => card_html(t, t.name === current_name)).join("");
		const locked_note =
			data.locked && !data.is_admin
				? `<div class="pui-note">${__("Your administrator has locked the theme. You can still change density.")}</div>`
				: !data.allow_user_theme && !data.is_admin
				? `<div class="pui-note">${__("Choosing your own theme is turned off by your administrator.")}</div>`
				: "";
		const admin_html = data.is_admin
			? `<div class="pui-admin">
					<div class="pui-section-title">${__("Administrator")}</div>
					<label class="pui-check-row"><input type="checkbox" class="pui-make-default">
						<span>${__("Make the selected theme the default for everyone")}</span></label>
					<label class="pui-check-row"><input type="checkbox" class="pui-lock" ${data.locked ? "checked" : ""}>
						<span>${__("Lock the default theme for everyone")}</span></label>
					<div class="pui-admin-links">
						<a href="/app/premium-ui-settings">${__("Premium UI Settings")}</a>
						<a href="/app/ui-theme">${__("Manage Themes")}</a>
						<a href="/app/theme-studio">${__("Theme Studio")}</a>
					</div>
					<div class="pui-hint">${__("Current default")}: <b>${esc(data.default_theme || "-")}</b></div>
			   </div>`
			: "";

		d.fields_dict.body.$wrapper.html(`
			<div class="pui-switcher">
				${locked_note}
				<div class="pui-section-title">${__("Theme")}</div>
				<div class="pui-theme-grid ${can_choose && !(data.locked && !data.is_admin) ? "" : "disabled"}">${themes_html}</div>
				<div class="pui-row">
					<div>
						<div class="pui-section-title">${__("Density")}</div>
						<div class="pui-segment" role="radiogroup">
							${DENSITIES.map(
								(x) =>
									`<button type="button" class="pui-seg ${x === density ? "active" : ""}" data-density="${x}">${__(x)}</button>`
							).join("")}
						</div>
					</div>
				</div>
				${admin_html}
				<div class="pui-hint">${__("Tip: if anything ever looks wrong, open the desk with ?pui_safe=1 to load plain Frappe.")}</div>
			</div>`);

		const theme_by_name = Object.fromEntries(data.themes.map((t) => [t.name, t]));
		const preview = () => premium_ui.preview(theme_by_name[chosen] || data.theme, density);

		d.$wrapper.on("click", ".pui-theme-card", function () {
			if (!can_choose || (data.locked && !data.is_admin)) return;
			chosen = $(this).attr("data-theme");
			d.$wrapper.find(".pui-theme-card").removeClass("selected").attr("aria-pressed", "false");
			$(this).addClass("selected").attr("aria-pressed", "true");
			preview();
		});
		d.$wrapper.on("click", ".pui-seg", function () {
			density = $(this).attr("data-density");
			d.$wrapper.find(".pui-seg").removeClass("active");
			$(this).addClass("active");
			preview();
		});
		d.onhide = () => {
			if (!saved) premium_ui.restore(snapshot);
		};
		d.show();
	};

	// Used by the UI Theme form buttons
	premium_ui.preview_theme = async function (name) {
		const data = await frappe.xcall("premium_ui.api.get_switcher_data");
		const t = data.themes.find((x) => x.name === name);
		if (!t) return frappe.msgprint(__("Enable 'Show in Theme Switcher' to preview this theme."));
		const snapshot = premium_ui.snapshot();
		premium_ui.preview(t, data.density);
		frappe.show_alert({ message: __("Previewing {0} for 10 seconds", [t.label]), indicator: "blue" }, 10);
		setTimeout(() => premium_ui.restore(snapshot), 10000);
	};

	premium_ui.save_preference = async function (name) {
		const state = await frappe.xcall("premium_ui.api.save_preference", { theme: name });
		premium_ui.apply_state(state);
		if (state.theme) premium_ui._set_frappe_mode(state.theme.mode, true);
		frappe.show_alert({ message: __("Theme applied"), indicator: "green" });
	};
})();
