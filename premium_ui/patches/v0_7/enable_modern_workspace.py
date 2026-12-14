import frappe


def execute():
	"""Modern dashboards start switched on."""
	frappe.reload_doc("premium_ui", "doctype", "premium_ui_settings")
	frappe.db.set_single_value("Premium UI Settings", "enable_modern_workspace", 1)
