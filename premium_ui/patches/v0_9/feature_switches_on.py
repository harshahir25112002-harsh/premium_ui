import frappe

NEW = (
	"enable_workspace_buttons",
	"enable_chart_colors",
	"enable_count_up",
	"enable_full_width",
	"enable_loading_splash",
	"enable_welcome_screen",
)


def execute():
	"""New on/off switches in Premium UI Settings start switched on, like the features
	already were. A value the administrator has already saved is kept."""
	for field in NEW:
		if frappe.db.get_single_value("Premium UI Settings", field) is None or not frappe.db.exists(
			"Singles", {"doctype": "Premium UI Settings", "field": field}
		):
			frappe.db.set_single_value("Premium UI Settings", field, 1)
	frappe.clear_document_cache("Premium UI Settings", "Premium UI Settings")
