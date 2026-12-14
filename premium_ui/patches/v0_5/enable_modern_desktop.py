import frappe


def execute():
	"""The modern Desktop (home page) starts switched on."""
	frappe.reload_doc("premium_ui", "doctype", "premium_ui_settings")
	frappe.db.set_single_value("Premium UI Settings", "enable_modern_desktop", 1)
