import frappe


def execute():
	"""Turn on the login captcha (requested default)."""
	frappe.reload_doc("premium_ui", "doctype", "premium_ui_settings")
	frappe.db.set_single_value("Premium UI Settings", "enable_login_captcha", 1)
