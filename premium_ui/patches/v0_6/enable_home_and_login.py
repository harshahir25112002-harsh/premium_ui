import frappe


def execute():
	"""Login page and loading skeletons start switched on."""
	frappe.reload_doc("premium_ui", "doctype", "premium_ui_settings")
	for field in ("enable_login_page", "enable_skeletons"):
		frappe.db.set_single_value("Premium UI Settings", field, 1)
