// Theme Studio: design a theme with live preview on the whole desk.
frappe.pages["theme-studio"].on_page_load = function (wrapper) {
	const page = frappe.ui.make_app_page({ parent: wrapper, title: __("Theme Studio"), single_column: true });
	new PremiumThemeStudio(page, wrapper);
};

frappe.pages["theme-studio"].on_page_show = function (wrapper) {
	wrapper.studio && wrapper.studio.preview();
};

class PremiumThemeStudio {
	constructor(page, wrapper) {
		this.page = page;
		this.wrapper = wrapper;
		wrapper.studio = this;
		this.loaded_from = null; // name of the theme loaded for editing
		this.make();
		// Leaving the page restores the user's real theme
		frappe.router.on("change", () => {
			if (frappe.get_route_str() !== "theme-studio" && this.previewing) {
				this.previewing = false;
				premium_ui.restore(this.snapshot);
			}
		});
	}

	async make() {
		await frappe.model.with_doctype("UI Theme");
		const meta = frappe.get_meta("UI Theme");
		const skip = new Set(["is_standard", "enabled", "description"]);
		const fields = meta.fields
			.filter((df) => !skip.has(df.fieldname))
			.map((df) => {
				const f = Object.assign({}, df);
				f.onchange = () => this.schedule_preview();
				delete f.reqd;
				return f;
			});

		this.page.set_primary_action(__("Save Theme"), () => this.save(), "save");
		this.page.set_secondary_action(__("Reset Preview"), () => this.reset());
		this.page.add_menu_item(__("Export JSON"), () => this.export_json());
		this.page.add_menu_item(__("Import JSON"), () => this.import_json());
		this.page.add_menu_item(__("Manage Themes"), () => frappe.set_route("List", "UI Theme"));

		this.loader = this.page.add_field({
			fieldtype: "Link",
			options: "UI Theme",
			fieldname: "load_theme",
			label: __("Start from theme"),
			change: () => {
				const v = this.loader.get_value();
				if (v && v !== this.loaded_from) this.load(v);
			},
		});

		const $body = $(`
			<div class="pui-studio">
				<div class="pui-studio-controls"></div>
				<div class="pui-studio-preview">
					<div class="pui-section-title">${__("Live preview")}</div>
					<p class="text-muted small">${__("Changes apply to the whole desk while you are on this page. Nothing is saved until you click Save Theme.")}</p>
					<div class="pui-studio-sample">
						<div class="pui-sample-row">
							<button class="btn btn-primary btn-sm">${__("Primary")}</button>
							<button class="btn btn-default btn-sm">${__("Default")}</button>
							<button class="btn btn-secondary btn-sm">${__("Secondary")}</button>
							<button class="btn btn-danger btn-sm">${__("Danger")}</button>
						</div>
						<div class="pui-sample-row">
							<span class="indicator-pill green">${__("Paid")}</span>
							<span class="indicator-pill orange">${__("Unpaid")}</span>
							<span class="indicator-pill red">${__("Overdue")}</span>
							<span class="indicator-pill blue">${__("Draft")}</span>
						</div>
						<div class="frappe-control pui-sample-control">
							<label class="control-label">${__("Customer")}</label>
							<input class="form-control" placeholder="${__("Type to search…")}">
						</div>
						<div class="frappe-control pui-sample-control">
							<label class="control-label">${__("Notes")}</label>
							<textarea class="form-control" rows="2"></textarea>
						</div>
						<table class="table table-bordered pui-sample-table">
							<thead><tr><th>${__("Item")}</th><th class="text-right">${__("Qty")}</th><th class="text-right">${__("Amount")}</th></tr></thead>
							<tbody>
								<tr><td>Widget A</td><td class="text-right">2</td><td class="text-right">1,200.00</td></tr>
								<tr><td>Widget B</td><td class="text-right">5</td><td class="text-right">3,450.00</td></tr>
							</tbody>
						</table>
					</div>
				</div>
			</div>`).appendTo(this.page.main);

		this.form = new frappe.ui.FieldGroup({ fields, body: $body.find(".pui-studio-controls")[0] });
		this.form.make();

		// Start from the user's current theme
		const current = premium_ui.get_state() && premium_ui.get_state().theme;
		this.snapshot = premium_ui.snapshot();
		if (current && current.name) {
			this.loader.set_value(current.name);
		} else {
			this.form.set_value("theme_name", __("My Theme"));
		}
	}

	async load(name) {
		const values = await frappe.xcall("premium_ui.api.get_theme_values", { name });
		this.loaded_from = name;
		this.loaded_is_standard = !!values.is_standard;
		const v = Object.assign({}, values);
		delete v.name;
		delete v.is_standard;
		if (this.loaded_is_standard) v.theme_name = __("{0} Copy", [values.theme_name]);
		this.setting_values = true;
		await this.form.set_values(v);
		this.setting_values = false;
		this.preview();
	}

	schedule_preview() {
		if (this.setting_values) return;
		clearTimeout(this._t);
		this._t = setTimeout(() => this.preview(), 250);
	}

	async preview() {
		if (!this.form) return;
		const payload = await frappe.xcall("premium_ui.api.preview_payload", { values: this.form.get_values(true) });
		if (!this.previewing) this.snapshot = premium_ui.snapshot();
		this.previewing = true;
		premium_ui.preview(payload, premium_ui.get_state() && premium_ui.get_state().density);
	}

	reset() {
		this.previewing = false;
		premium_ui.restore(this.snapshot);
		frappe.show_alert({ message: __("Preview reset to your current theme"), indicator: "blue" });
	}

	async save() {
		const values = this.form.get_values(true);
		if (!values.theme_name) return frappe.msgprint(__("Give the theme a name."));
		const can_overwrite = this.loaded_from && !this.loaded_is_standard;
		let overwrite = null;
		if (can_overwrite) {
			const choice = await new Promise((resolve) => {
				frappe.confirm(
					__("Update the existing theme {0}? Choose No to save as a new theme.", [this.loaded_from.bold()]),
					() => resolve("update"),
					() => resolve("new")
				);
			});
			if (choice === "update") overwrite = this.loaded_from;
		}
		const name = await frappe.xcall("premium_ui.api.save_studio_theme", { values, overwrite });
		this.loaded_from = name;
		this.loaded_is_standard = false;
		this.loader.set_value(name);
		frappe.show_alert({ message: __("Theme {0} saved", [name]), indicator: "green" });
		frappe.confirm(__("Apply {0} for everyone now?", [name.bold()]), () => {
			this.previewing = false;
			premium_ui.save_preference(name);
		});
	}

	export_json() {
		const v = this.form.get_values(true);
		const blob = new Blob([JSON.stringify(Object.assign({ premium_ui_theme: 1 }, v), null, 2)], {
			type: "application/json",
		});
		const a = document.createElement("a");
		a.href = URL.createObjectURL(blob);
		a.download = `${frappe.scrub(v.theme_name || "theme")}.theme.json`;
		a.click();
		setTimeout(() => URL.revokeObjectURL(a.href), 1000);
	}

	import_json() {
		const d = new frappe.ui.Dialog({
			title: __("Import Theme JSON"),
			fields: [{ fieldtype: "Code", fieldname: "json", label: __("Paste theme JSON"), options: "JSON" }],
			primary_action_label: __("Import"),
			primary_action: async ({ json }) => {
				let v;
				try {
					v = JSON.parse(json || "{}");
				} catch (e) {
					return frappe.msgprint(__("That is not valid JSON."));
				}
				delete v.premium_ui_theme;
				delete v.name;
				delete v.is_standard;
				this.loaded_from = null;
				this.setting_values = true;
				await this.form.set_values(v);
				this.setting_values = false;
				this.preview();
				d.hide();
			},
		});
		d.show();
	}
}
