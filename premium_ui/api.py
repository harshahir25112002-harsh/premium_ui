# Copyright (c) 2026, SciQuire and contributors
# For license information, please see license.txt

import frappe
from frappe import _

from premium_ui.theme_engine import DENSITIES, build_payload

THEME_FIELDS = [
	"name", "theme_name", "base_mode", "is_standard", "description", "primary_color", "primary_text_color",
	"accent_color", "background_color", "surface_color", "control_bg", "border_color", "text_color",
	"heading_color", "muted_text_color", "sidebar_color", "sidebar_text_color", "button_style",
	"border_radius", "shadow", "font_family", "form_style", "surface_effect", "custom_css",
]


def _settings():
	return frappe.get_cached_doc("Premium UI Settings")


def _is_admin():
	return "System Manager" in frappe.get_roles()


def _get_pref(user=None):
	user = user or frappe.session.user
	if frappe.db.exists("UI User Preference", user):
		return frappe.db.get_value("UI User Preference", user, ["theme", "density"], as_dict=True)
	return frappe._dict()


def _theme_row(name):
	if not name:
		return None
	rows = frappe.get_all("UI Theme", filters={"name": name}, fields=THEME_FIELDS, limit=1)
	return rows[0] if rows else None


def _quick_actions(s):
	"""Quick actions the current user may use. Unknown doctypes and missing permissions are dropped."""
	if not s.get("enable_quick_actions"):
		return []
	out = []
	for row in s.get("quick_actions") or []:
		item = {"label": row.label, "type": row.action_type, "icon": row.icon or "zap", "color": (row.color or "Blue").lower()}
		if row.action_type == "Open Route":
			route = (row.route or "").strip()
			if not route.startswith("/"):
				continue
			item["route"] = route
		else:
			dt = row.document_type
			if not dt or not frappe.db.exists("DocType", dt):
				continue
			ptype = "create" if row.action_type == "New Document" else "read"
			if not frappe.has_permission(dt, ptype):
				continue
			item["doctype"] = dt
		out.append(item)
	return out


def resolve_for_user(user=None):
	"""Settings + the theme this user should see right now."""
	s = _settings()
	pref = _get_pref(user)
	locked = bool(s.lock_theme)
	allow = bool(s.allow_user_theme) and not locked

	theme_name = s.default_theme
	if allow and pref.get("theme"):
		theme_name = pref.theme
	row = _theme_row(theme_name) or _theme_row(s.default_theme)

	density = pref.get("density") if pref.get("density") in DENSITIES else (s.default_density or "Comfortable")
	return frappe._dict(
		enabled=bool(s.enabled),
		locked=locked,
		allow_user_theme=allow,
		default_theme=s.default_theme,
		user_theme=pref.get("theme"),
		density=density,
		features=frappe._dict(
			buttons=bool(s.enable_premium_buttons),
			forms=bool(s.enable_premium_forms),
			advanced_list=bool(s.enable_advanced_list),
			grid_view=bool(s.enable_grid_view),
			app_launcher=bool(s.enable_app_launcher),
			sticky_notes=bool(s.enable_sticky_notes),
			language_switcher=bool(s.enable_language_switcher),
			modern_sidebar=bool(s.get("enable_modern_sidebar")),
			modern_desktop=bool(s.get("enable_modern_desktop")),
			modern_workspace=bool(s.get("enable_modern_workspace")),
			skeletons=bool(s.get("enable_skeletons")),
			motion=bool(s.get("enable_motion")),
			quick_actions=bool(s.get("enable_quick_actions")),
		),
		quick_actions=_quick_actions(s),
		theme=build_payload(row) if row else None,
	)


@frappe.whitelist()
def get_switcher_data():
	state = resolve_for_user()
	rows = frappe.get_all(
		"UI Theme", filters={"enabled": 1}, fields=THEME_FIELDS, order_by="is_standard desc, theme_name asc"
	)
	state.themes = [build_payload(r) | {"is_standard": r.is_standard, "description": r.description} for r in rows]
	state.is_admin = _is_admin()
	return state


@frappe.whitelist()
def save_preference(theme=None, density=None):
	if frappe.session.user == "Guest":
		frappe.throw(_("Not permitted"), frappe.PermissionError)
	s = _settings()
	if theme:
		if s.lock_theme and not _is_admin():
			frappe.throw(_("The theme is locked by your administrator."))
		if not s.allow_user_theme and not _is_admin():
			frappe.throw(_("Choosing your own theme is turned off by your administrator."))
		if not frappe.db.exists("UI Theme", {"name": theme, "enabled": 1}):
			frappe.throw(_("Theme {0} not found").format(theme))
	if density and density not in DENSITIES:
		frappe.throw(_("Invalid density"))

	user = frappe.session.user
	if frappe.db.exists("UI User Preference", user):
		doc = frappe.get_doc("UI User Preference", user)
	else:
		doc = frappe.new_doc("UI User Preference")
		doc.user = user
	if theme:
		doc.theme = theme
	if density:
		doc.density = density
	doc.save(ignore_permissions=True)
	return resolve_for_user()


@frappe.whitelist()
def set_global_default(theme, lock=0):
	frappe.only_for("System Manager")
	if not frappe.db.exists("UI Theme", theme):
		frappe.throw(_("Theme {0} not found").format(theme))
	s = frappe.get_doc("Premium UI Settings")
	s.default_theme = theme
	s.lock_theme = 1 if frappe.utils.cint(lock) else 0
	s.save()
	return resolve_for_user()


def extend_bootinfo(bootinfo):
	if frappe.session.user == "Guest":
		return
	try:
		bootinfo.premium_ui = resolve_for_user()
	except Exception:
		# Never let the theme break login / desk load.
		frappe.log_error(title="Premium UI: boot failed")
		bootinfo.premium_ui = {"enabled": False}


# ---------------------------------------------------------------- Theme Studio

STUDIO_FIELDS = [f for f in THEME_FIELDS if f not in ("name", "is_standard")] + ["enabled"]


def _clean_studio_values(values):
	values = frappe.parse_json(values) if isinstance(values, str) else (values or {})
	return frappe._dict({k: values.get(k) for k in STUDIO_FIELDS if k in values})


@frappe.whitelist()
def preview_payload(values):
	"""Build a theme payload from unsaved Theme Studio values (nothing is stored)."""
	frappe.only_for("System Manager")
	v = _clean_studio_values(values)
	v.name = v.theme_name or "studio-preview"
	return build_payload(v)


@frappe.whitelist()
def save_studio_theme(values, overwrite=None):
	"""Create a new custom theme, or update a custom one (standard themes are never overwritten)."""
	frappe.only_for("System Manager")
	v = _clean_studio_values(values)
	if not v.get("theme_name"):
		frappe.throw(_("Give the theme a name."))
	if overwrite:
		doc = frappe.get_doc("UI Theme", overwrite)
		if doc.is_standard:
			frappe.throw(_("Standard themes cannot be overwritten. Save it under a new name."))
		v.pop("theme_name", None)  # renaming is done from the form
	else:
		if frappe.db.exists("UI Theme", v.theme_name):
			frappe.throw(_("A theme named {0} already exists.").format(frappe.bold(v.theme_name)))
		doc = frappe.new_doc("UI Theme")
	doc.update(v)
	doc.is_standard = 0
	doc.save()
	return doc.name


@frappe.whitelist()
def get_theme_values(name):
	frappe.only_for("System Manager")
	row = _theme_row(name)
	if not row:
		frappe.throw(_("Theme {0} not found").format(name))
	return row


# ---------------------------------------------------------------- Language


@frappe.whitelist()
def get_languages():
	return {
		"current": frappe.db.get_value("User", frappe.session.user, "language") or frappe.local.lang,
		"languages": frappe.get_all(
			"Language", filters={"enabled": 1}, fields=["name", "language_name"], order_by="language_name asc"
		),
	}


@frappe.whitelist()
def set_my_language(language):
	if frappe.session.user == "Guest":
		frappe.throw(_("Not permitted"), frappe.PermissionError)
	if not _settings().enable_language_switcher:
		frappe.throw(_("The language switcher is turned off."))
	if not frappe.db.exists("Language", {"name": language, "enabled": 1}):
		frappe.throw(_("Language {0} is not enabled").format(language))
	frappe.db.set_value("User", frappe.session.user, "language", language)
	frappe.clear_cache(user=frappe.session.user)
	return language


# ---------------------------------------------------------------- Sticky notes

NOTE_COLORS = ("Yellow", "Green", "Blue", "Pink", "Purple", "Gray")


def _notes_enabled():
	if not _settings().enable_sticky_notes:
		frappe.throw(_("Sticky notes are turned off."))


@frappe.whitelist()
def get_notes(reference_doctype=None, reference_name=None):
	_notes_enabled()
	fields = ["name", "content", "color", "pinned", "reference_doctype", "reference_name", "modified"]
	mine = {"owner": frappe.session.user}
	notes = frappe.get_all("UI Sticky Note", filters=mine, fields=fields, order_by="pinned desc, modified desc", limit=200)
	return {
		"notes": notes,
		"here": [n for n in notes if reference_doctype and n.reference_doctype == reference_doctype and n.reference_name == reference_name],
	}


@frappe.whitelist()
def save_note(name=None, content=None, color=None, pinned=None, reference_doctype=None, reference_name=None):
	_notes_enabled()
	if name:
		doc = frappe.get_doc("UI Sticky Note", name)
		if doc.owner != frappe.session.user:
			frappe.throw(_("Not permitted"), frappe.PermissionError)
	else:
		doc = frappe.new_doc("UI Sticky Note")
		if reference_doctype and reference_name:
			doc.reference_doctype = reference_doctype
			doc.reference_name = reference_name
	if content is not None:
		doc.content = content
	if color in NOTE_COLORS:
		doc.color = color
	if pinned is not None:
		doc.pinned = frappe.utils.cint(pinned)
	doc.save()
	return doc.as_dict()


@frappe.whitelist()
def delete_note(name):
	_notes_enabled()
	doc = frappe.get_doc("UI Sticky Note", name)
	if doc.owner != frappe.session.user:
		frappe.throw(_("Not permitted"), frappe.PermissionError)
	doc.delete()
	return True
