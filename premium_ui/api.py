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


def _session_expiry_seconds():
	"""System Settings > Session Expiry (idle time), in seconds; 0 if unknown."""
	try:
		from frappe.sessions import get_expiry_in_seconds

		return int(get_expiry_in_seconds() or 0)
	except Exception:
		return 0


def resolve_for_user(user=None):
	"""Settings + the theme this user should see right now."""
	# One look for everyone: only an administrator chooses the theme and density.
	s = _settings()
	row = _theme_row(s.default_theme)
	density = s.default_density if s.default_density in DENSITIES else "Comfortable"
	return frappe._dict(
		enabled=bool(s.enabled),
		locked=True,
		allow_user_theme=False,
		default_theme=s.default_theme,
		density=density,
		features=frappe._dict(
			buttons=bool(s.enable_premium_buttons),
			forms=bool(s.enable_premium_forms),
			advanced_list=bool(s.enable_advanced_list),
			grid_view=bool(s.enable_grid_view),
			sticky_notes=bool(s.enable_sticky_notes),
			modern_sidebar=bool(s.get("enable_modern_sidebar")),
			modern_desktop=bool(s.get("enable_modern_desktop")),
			modern_workspace=bool(s.get("enable_modern_workspace")),
			skeletons=bool(s.get("enable_skeletons")),
			motion=bool(s.get("enable_motion")),
			quick_actions=bool(s.get("enable_quick_actions")),
			workspace_buttons=bool(s.get("enable_workspace_buttons")),
			chart_colors=bool(s.get("enable_chart_colors")),
			count_up=bool(s.get("enable_count_up")),
			full_width=bool(s.get("enable_full_width")),
			loading_splash=bool(s.get("enable_loading_splash")),
			welcome_screen=bool(s.get("enable_welcome_screen")),
			session_redirect=bool(s.get("enable_session_redirect")),
		),
		session_expiry=_session_expiry_seconds(),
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
def apply_for_everyone(theme=None, density=None):
	"""Administrator only: the chosen theme (and density) becomes the look for every user
	and for the login page."""
	frappe.only_for("System Manager")
	s = frappe.get_doc("Premium UI Settings")
	if theme:
		if not frappe.db.exists("UI Theme", {"name": theme, "enabled": 1}):
			frappe.throw(_("Theme {0} not found").format(theme))
		s.default_theme = theme
	if density:
		if density not in DENSITIES:
			frappe.throw(_("Invalid density"))
		s.default_density = density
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


# ---------------------------------------------------------------- Loading screen
# Frappe shows a plain white page with the logo while the desk starts. This small
# stylesheet (linked in the desk <head>, before that page is drawn) paints it in the
# user's theme, so a refresh never flashes white. Any problem: empty CSS, stock look.


def _splash_css():
	if frappe.session.user == "Guest":
		return ""
	state = resolve_for_user()
	if not (state.get("enabled") and state.features.get("loading_splash")):
		return ""
	theme = state.get("theme")
	if not theme:
		return ""
	from premium_ui.theme_engine import FRAPPE_BASE, clean_color

	mode = theme.get("mode") or "light"
	bg = clean_color((theme.get("palette") or {}).get("--bg-color")) or FRAPPE_BASE[mode]["bg"]
	brand = clean_color((theme.get("accent") or {}).get("--pui-brand")) or "#2563eb"
	glow = f"color-mix(in srgb,{brand} {'14' if mode == 'light' else '24'}%,transparent)"
	return (
		f"html{{background:{bg};color-scheme:{mode}}}"
		f"body>.splash{{position:fixed;inset:0;top:0;left:0;transform:none;-webkit-transform:none;z-index:1;"
		f"display:flex;flex-direction:column;align-items:center;justify-content:center;"
		f"background:radial-gradient(55% 45% at 50% 42%,{glow},transparent 70%),{bg}}}"
		f"body>.splash img{{box-sizing:content-box;max-height:52px;max-width:180px!important;padding:22px 28px;"
		f"border-radius:26px;background:#fff;box-shadow:0 0 0 8px color-mix(in srgb,{brand} 9%,transparent),"
		f"0 26px 54px -22px color-mix(in srgb,{brand} 55%,transparent)}}"
		f"body>.splash::after{{content:'';width:120px;height:3px;margin-top:28px;border-radius:3px;"
		f"background:linear-gradient(90deg,transparent,{brand},transparent) 0 0/200% 100%;"
		f"animation:pui-splash 1.1s linear infinite}}"
		"@keyframes pui-splash{from{background-position:100% 0}to{background-position:-100% 0}}"
		"@media (prefers-reduced-motion:reduce){body>.splash::after{animation:none}}"
	)


@frappe.whitelist(allow_guest=True, methods=["GET"])
def splash_css():
	try:
		css = _splash_css()
	except Exception:
		css = ""
	frappe.response["type"] = "download"
	frappe.response["filename"] = "premium_ui_splash.css"
	frappe.response["content_type"] = "text/css"
	frappe.response["display_content_as"] = "inline"
	frappe.response["filecontent"] = css
