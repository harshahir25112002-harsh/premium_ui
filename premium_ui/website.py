# Copyright (c) 2026, SciQuire and contributors
# For license information, please see license.txt
"""Login page styling (website side).

Adds the class `pui-login` to the login page body and the default theme's
colours as CSS variables. The stylesheet only targets `body.pui-login`, so with
the feature (or the whole app) switched off the login page is stock Frappe.
Nothing about how login works is changed: same form, same fields, same scripts.
"""

import frappe

from premium_ui.theme_engine import clean_color, mix, readable, readable_text_on


def update_website_context(context):
	try:
		if (context.get("path") or "").strip("/") != "login":
			return
		s = frappe.get_cached_doc("Premium UI Settings")
		if not (s.enabled and s.get("enable_login_page")):
			return
		theme = {}
		name = s.default_theme  # the administrator's theme, same as everyone sees inside
		if name:
			theme = frappe.db.get_value("UI Theme", name, ["primary_color", "base_mode"], as_dict=True) or {}
		brand = clean_color(theme.get("primary_color")) or "#2563eb"
		# one colour family, always readable on the light login page
		primary = readable(brand, ["#ffffff"], 4.5)
		accent = mix(brand, "#ffffff", 0.78)
		css = (
			":root{"
			f"--pui-login-primary:{primary};--pui-login-accent:{accent};"
			f"--pui-login-on-primary:{readable_text_on(primary)};"
			"}"
		)
		body_class = (context.get("body_class") or "") + " pui-login"
		return {
			"body_class": body_class.strip(),
			"colocated_css": (context.get("colocated_css") or "") + css,
		}
	except Exception:
		# never break the login page
		frappe.log_error(title="Premium UI: login styling skipped")
		return None


def mark_welcome(login_manager=None):
	"""After a successful sign-in, leave a short-lived cookie so the desk plays the
	welcome screen once. Never blocks login."""
	try:
		s = frappe.get_cached_doc("Premium UI Settings")
		if not (s.enabled and s.get("enable_welcome_screen")):
			return
		cm = getattr(frappe.local, "cookie_manager", None)
		if cm:
			cm.set_cookie("pui_welcome", "1", max_age=120)
	except Exception:
		pass
