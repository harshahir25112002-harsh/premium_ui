frappe.listview_settings["UI Theme"] = {
	add_fields: ["primary_color", "accent_color", "base_mode", "is_standard"],
	get_indicator(doc) {
		return doc.base_mode === "Dark" ? [__("Dark"), "gray", "base_mode,=,Dark"] : [__("Light"), "blue", "base_mode,=,Light"];
	},
	formatters: {
		theme_name(value, df, doc) {
			const sw = (c) =>
				c ? `<span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${frappe.utils.escape_html(c)};margin-inline-end:4px;vertical-align:middle"></span>` : "";
			return `${sw(doc.primary_color)}${sw(doc.accent_color)}${frappe.utils.escape_html(value)}`;
		},
	},
};
