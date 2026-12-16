# Copyright (c) 2026, SciQuire and contributors
# For license information, please see license.txt

import json
import os

import frappe

NAVBAR_LABELS = ("Premium Theme", "App Launcher", "My Notes", "Language")
SUPPORTED_MAJOR = 16


def check_frappe_version():
	major = int(frappe.__version__.split(".")[0])
	if major != SUPPORTED_MAJOR:
		frappe.throw(
			f"Premium UI (this branch) supports Frappe v{SUPPORTED_MAJOR} only. "
			f"This site runs Frappe {frappe.__version__}. Install the matching version-{major} branch instead."
		)


def before_install():
	check_frappe_version()


def after_install():
	sync_presets()
	ensure_settings()
	add_default_quick_actions()
	sync_navbar()


def after_migrate():
	sync_presets()
	ensure_settings()
	sync_navbar()


def sync_presets():
	"""Create/refresh the standard themes shipped with the app. Custom themes are never touched."""
	remove_old_presets()
	path = os.path.join(os.path.dirname(__file__), "premium_ui", "theme_presets.json")
	with open(path) as f:
		presets = json.load(f)

	frappe.flags.pui_syncing_presets = True
	try:
		for p in presets:
			name = p["theme_name"]
			if frappe.db.exists("UI Theme", name):
				doc = frappe.get_doc("UI Theme", name)
				if not doc.is_standard:
					continue  # a user's own theme with the same name: leave it alone
			else:
				doc = frappe.new_doc("UI Theme")
			# reset every style field so removed values don't linger
			for field in (
				"primary_color", "primary_text_color", "accent_color", "background_color", "surface_color",
				"control_bg", "border_color", "text_color", "heading_color", "muted_text_color",
				"sidebar_color", "sidebar_text_color", "custom_css",
			):
				doc.set(field, None)
			doc.surface_effect = "None"
			doc.update(p)
			doc.is_standard = 1
			if doc.is_new():
				doc.enabled = 1
			doc.flags.ignore_permissions = True
			doc.save()
	finally:
		frappe.flags.pui_syncing_presets = False


# Standard themes that are no longer shipped. Removed on every site at migrate; a user's
# own (non-standard) theme with the same name is never touched.
REMOVED_PRESETS = ("Midnight", "Royal Purple", "Rose", "Graphite", "Aurora Glass", "Emerald Glass")


def remove_old_presets():
	for name in REMOVED_PRESETS:
		if not frappe.db.get_value("UI Theme", {"name": name, "is_standard": 1}):
			continue
		# nothing may keep pointing at it
		frappe.db.set_value("UI User Preference", {"theme": name}, "theme", None, update_modified=False)
		if frappe.db.get_single_value("Premium UI Settings", "default_theme") == name:
			frappe.db.set_single_value("Premium UI Settings", "default_theme", "Premium Light")
		frappe.flags.pui_syncing_presets = True
		try:
			frappe.delete_doc("UI Theme", name, ignore_permissions=True, force=True)
		finally:
			frappe.flags.pui_syncing_presets = False


def ensure_settings():
	s = frappe.get_single("Premium UI Settings")
	if not s.default_theme or not frappe.db.exists("UI Theme", s.default_theme):
		s.default_theme = "Premium Light"
		s.flags.ignore_permissions = True
		s.save()


DEFAULT_QUICK_ACTIONS = (
	("New Sales Invoice", "New Document", "Sales Invoice", "file-plus", "Blue"),
	("New Payment", "New Document", "Payment Entry", "wallet", "Green"),
	("New Customer", "New Document", "Customer", "user-plus", "Purple"),
	("New Item", "New Document", "Item", "package-plus", "Orange"),
	("Notifications", "Open List", "Notification Log", "bell", "Pink"),
)


def add_default_quick_actions():
	"""Fill the Quick Actions table once, only with doctypes this site actually has."""
	s = frappe.get_single("Premium UI Settings")
	if s.get("quick_actions"):
		return
	for label, action_type, doctype, icon, color in DEFAULT_QUICK_ACTIONS:
		if frappe.db.exists("DocType", doctype):
			s.append("quick_actions", {"label": label, "action_type": action_type,
				"document_type": doctype, "icon": icon, "color": color})
	s.flags.ignore_permissions = True
	s.save()


def sync_navbar():
	"""Adds the 'Premium Theme' item to the user menu (Frappe's standard_navbar_items hook)."""
	try:
		from frappe.core.doctype.navbar_settings.navbar_settings import sync_standard_items

		sync_standard_items()
		_refresh_own_navbar_items()
	except Exception:
		frappe.log_error(title="Premium UI: navbar sync failed")


def _refresh_own_navbar_items():
	"""Frappe's sync adds new standard items but never updates existing ones: bring our
	own rows (and only ours) in line with hooks.py (condition, action, icon)."""
	from premium_ui import hooks

	wanted = {d["item_label"]: d for d in getattr(hooks, "standard_navbar_items", [])}
	ns = frappe.get_single("Navbar Settings")
	changed = False
	for row in ns.settings_dropdown:
		src = wanted.get(row.item_label) if row.is_standard else None
		if not src:
			continue
		for field in ("condition", "action", "icon"):
			if src.get(field) and row.get(field) != src[field]:
				row.set(field, src[field])
				changed = True
	if changed:
		ns.flags.ignore_permissions = True
		ns.save()


def before_uninstall():
	"""Remove our user-menu item so nothing points at code that is going away."""
	try:
		ns = frappe.get_single("Navbar Settings")
		ns.set("settings_dropdown", [d for d in ns.settings_dropdown if not (d.is_standard and d.item_label in NAVBAR_LABELS)])
		ns.flags.ignore_permissions = True
		ns.save()
	except Exception:
		frappe.log_error(title="Premium UI: navbar cleanup failed")
