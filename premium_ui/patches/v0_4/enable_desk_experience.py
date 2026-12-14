import frappe


def execute():
	"""v0.4 desk features start switched on, with a starter set of quick actions."""
	frappe.reload_doc("premium_ui", "doctype", "ui_quick_action")
	frappe.reload_doc("premium_ui", "doctype", "premium_ui_settings")
	frappe.reload_doc("premium_ui", "doctype", "ui_theme")
	for field in ("enable_modern_sidebar", "enable_motion", "enable_quick_actions"):
		frappe.db.set_single_value("Premium UI Settings", field, 1)

	from premium_ui.install import add_default_quick_actions

	add_default_quick_actions()
