import frappe

OLD_FIELDS = (
	"allow_user_theme",
	"lock_theme",
	"enable_app_launcher",
	"enable_language_switcher",
	"login_style",
	"login_tagline",
)


def execute():
	"""v0.9: one theme for everyone, chosen by an administrator.

	Keeps today's look: the theme an administrator was using becomes the theme for all.
	Removed settings are cleaned out of the database."""
	frappe.reload_doc("premium_ui", "doctype", "premium_ui_settings")

	chosen = frappe.db.get_value("DefaultValue", {"parent": "__default", "defkey": "premium_ui_login_theme"}, "defvalue")
	if not chosen:
		admins = set(frappe.get_all("Has Role", filters={"role": "System Manager", "parenttype": "User"}, pluck="parent"))
		admins.add("Administrator")
		prefs = frappe.get_all(
			"UI User Preference",
			filters={"user": ["in", list(admins)], "theme": ["is", "set"]},
			fields=["theme"],
			order_by="modified desc",
			limit=1,
		)
		chosen = prefs[0].theme if prefs else None
	if chosen and frappe.db.exists("UI Theme", {"name": chosen, "enabled": 1}):
		frappe.db.set_single_value("Premium UI Settings", "default_theme", chosen)

	frappe.db.delete("DefaultValue", {"parent": "__default", "defkey": "premium_ui_login_theme"})
	frappe.db.delete("Singles", {"doctype": "Premium UI Settings", "field": ["in", OLD_FIELDS]})
	frappe.clear_cache()
