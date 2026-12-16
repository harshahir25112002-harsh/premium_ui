frappe.listview_settings["UI Theme"] = {
	// the theme name is the record name, so one plain Theme Name column is enough
	hide_name_column: true,
	hide_name_filter: true,
	add_fields: ["base_mode", "is_standard"],
	get_indicator(doc) {
		return doc.base_mode === "Dark" ? [__("Dark"), "gray", "base_mode,=,Dark"] : [__("Light"), "blue", "base_mode,=,Light"];
	},
};
