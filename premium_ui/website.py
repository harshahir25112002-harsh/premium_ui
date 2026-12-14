# Copyright (c) 2026, SciQuire and contributors
# For license information, please see license.txt
"""Login page styling (website side).

Adds the class `pui-login` to the login page body and the default theme's
colours as CSS variables. The stylesheet only targets `body.pui-login`, so with
the feature (or the whole app) switched off the login page is stock Frappe.
Nothing about how login works is changed: same form, same fields, same scripts.
"""

import frappe

from premium_ui.theme_engine import clean_color, readable_text_on


def _css_string(text):
	"""Safe CSS string literal for `content:` (no markup, no line breaks)."""
	text = " ".join(str(text or "").split())[:140]
	text = text.replace("\\", "").replace('"', "'").replace("<", "").replace(">", "")
	return f'"{text}"'


def update_website_context(context):
	try:
		if (context.get("path") or "").strip("/") != "login":
			return
		s = frappe.get_cached_doc("Premium UI Settings")
		if not (s.enabled and s.get("enable_login_page")):
			return
		theme = {}
		if s.default_theme:
			theme = frappe.db.get_value(
				"UI Theme", s.default_theme, ["primary_color", "accent_color", "base_mode"], as_dict=True
			) or {}
		primary = clean_color(theme.get("primary_color")) or "#6d4aff"
		accent = clean_color(theme.get("accent_color")) or primary
		dark = "1" if s.get("login_style") == "Dark" else "0"
		css = (
			":root{"
			f"--pui-login-primary:{primary};--pui-login-accent:{accent};"
			f"--pui-login-on-primary:{readable_text_on(primary)};"
			f"--pui-login-tagline:{_css_string(s.get('login_tagline'))};"
			"}"
		)
		body_class = (context.get("body_class") or "") + " pui-login" + (" pui-login-dark" if dark == "1" else "")
		return {
			"body_class": body_class.strip(),
			"colocated_css": (context.get("colocated_css") or "") + css,
		}
	except Exception:
		# never break the login page
		frappe.log_error(title="Premium UI: login styling skipped")
		return None
