import frappe


def execute():
	"""Features added in v0.3 start switched on for existing sites."""
	frappe.reload_doc("premium_ui", "doctype", "premium_ui_settings")
	for field in (
		"enable_advanced_list",
		"enable_grid_view",
		"enable_app_launcher",
		"enable_sticky_notes",
		"enable_language_switcher",
	):
		frappe.db.set_single_value("Premium UI Settings", field, 1)
