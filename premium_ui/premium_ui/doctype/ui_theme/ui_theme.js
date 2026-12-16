// Copyright (c) 2026, SciQuire and contributors
// For license information, please see license.txt

frappe.ui.form.on("UI Theme", {
	refresh(frm) {
		if (frm.doc.is_standard) {
			frm.set_intro(
				__("This is a standard theme and cannot be edited. Use Menu → Duplicate to customise it."),
				"blue"
			);
			frm.disable_save();
		}
		if (!frm.is_new()) {
			frm.add_custom_button(__("Preview"), () => premium_ui.preview_theme(frm.doc.name));
			if (frappe.user.has_role("System Manager")) frm.add_custom_button(__("Apply for Everyone"), () => premium_ui.save_preference(frm.doc.name));
		}
	},
});
