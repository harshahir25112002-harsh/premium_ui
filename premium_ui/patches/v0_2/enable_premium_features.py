import frappe


def execute():
	"""New feature toggles (v0.2) start switched on for sites installed before they existed."""
	frappe.reload_doc("premium_ui", "doctype", "premium_ui_settings")
	for field in ("enable_premium_buttons", "enable_premium_forms"):
		frappe.db.set_single_value("Premium UI Settings", field, 1)
