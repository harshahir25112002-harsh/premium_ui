import frappe


def execute():
	"""The new "Open Login Page when Session Expires" switch starts on. A saved value is kept."""
	if not frappe.db.exists("Singles", {"doctype": "Premium UI Settings", "field": "enable_session_redirect"}):
		frappe.db.set_single_value("Premium UI Settings", "enable_session_redirect", 1)
	frappe.clear_document_cache("Premium UI Settings", "Premium UI Settings")
