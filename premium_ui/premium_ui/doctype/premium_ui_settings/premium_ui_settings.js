// Copyright (c) 2026, SciQuire and contributors
// For license information, please see license.txt

frappe.ui.form.on("Premium UI Settings", {
	refresh(frm) {
		frm.add_custom_button(__("Open Theme Switcher"), () => premium_ui.open_theme_switcher());
		frm.add_custom_button(__("Manage Themes"), () => frappe.set_route("List", "UI Theme"));
		frm.add_custom_button(__("Theme Studio"), () => frappe.set_route("theme-studio"));
	},
	after_save() {
		frappe.show_alert({ message: __("Saved. Reloading to apply…"), indicator: "green" });
		setTimeout(() => window.location.reload(), 600);
	},
});
