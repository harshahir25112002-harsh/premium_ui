# Copyright (c) 2026, SciQuire and contributors
# For license information, please see license.txt
"""Turns a UI Theme record into a payload of CSS variables for the desk.

Only Frappe's own CSS variables are overridden, so the desk keeps all of its
standard behaviour; an empty colour simply keeps Frappe's default.
"""

import re

import frappe

HEX_RE = re.compile(r"^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$")

# Palette colours: applied only while Frappe is in the theme's base mode.
PALETTE_VARS = {
	"background_color": ["--bg-color"],
	"surface_color": [
		"--fg-color",
		"--card-bg",
		"--modal-bg",
		"--popover-bg",
		"--navbar-bg",
		"--surface-modal",
	],
	"control_bg": ["--control-bg", "--btn-default-bg", "--subtle-fg", "--awesomplete-hover-bg"],
	"border_color": ["--border-color", "--table-border-color", "--sidebar-border-color", "--divider-color"],
	"text_color": ["--text-color", "--ink-gray-8", "--ink-gray-7"],
	"heading_color": ["--heading-color", "--ink-gray-9"],
	"muted_text_color": ["--text-muted", "--ink-gray-6", "--ink-gray-5"],
	"sidebar_color": ["--surface-menu-bar"],
}

RADIUS = {
	"Sharp": {"--border-radius-tiny": "2px", "--border-radius-sm": "3px", "--border-radius": "4px",
		"--border-radius-md": "5px", "--border-radius-lg": "6px", "--border-radius-xl": "8px"},
	"Rounded": {"--border-radius-tiny": "6px", "--border-radius-sm": "8px", "--border-radius": "10px",
		"--border-radius-md": "12px", "--border-radius-lg": "14px", "--border-radius-xl": "18px"},
	"Extra Rounded": {"--border-radius-tiny": "8px", "--border-radius-sm": "10px", "--border-radius": "14px",
		"--border-radius-md": "16px", "--border-radius-lg": "18px", "--border-radius-xl": "22px"},
}

SHADOW = {
	"None": "none",
	"Soft": "0 1px 2px rgba(16,24,40,.04), 0 1px 3px rgba(16,24,40,.06)",
	"Medium": "0 2px 4px rgba(16,24,40,.06), 0 4px 12px rgba(16,24,40,.08)",
	"Strong": "0 4px 8px rgba(16,24,40,.08), 0 12px 28px rgba(16,24,40,.14)",
}

FONTS = {
	"System UI": 'system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", "Helvetica Neue", Arial, sans-serif',
	"Rounded": 'ui-rounded, "SF Pro Rounded", "Nunito", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
}

BUTTON_STYLES = {"Solid", "Soft", "Outline", "Gradient", "Pill", "Flat", "3D"}
FORM_STYLES = {"Cards", "Clean", "Classic"}
DENSITIES = {"Comfortable", "Compact", "Spacious"}


def clean_color(value):
	value = (value or "").strip()
	return value if HEX_RE.match(value) else None


def _rgb(hex_color):
	h = hex_color.lstrip("#")
	if len(h) == 3:
		h = "".join(c * 2 for c in h)
	return tuple(int(h[i : i + 2], 16) for i in (0, 2, 4))


def readable_text_on(hex_color):
	"""White or near-black text, whichever has better contrast on the colour."""

	def channel(c):
		c = c / 255
		return c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4

	r, g, b = (channel(c) for c in _rgb(hex_color))
	lum = 0.2126 * r + 0.7152 * g + 0.0722 * b
	return "#111827" if lum > 0.45 else "#ffffff"


def build_payload(theme):
	"""theme: UI Theme document or dict. Returns a JSON-safe dict."""
	from frappe.model.document import Document

	t = theme.as_dict() if isinstance(theme, Document) else frappe._dict(theme)

	palette = {}
	for field, var_names in PALETTE_VARS.items():
		c = clean_color(t.get(field))
		if c:
			for v in var_names:
				palette[v] = c

	accent = {}
	primary = clean_color(t.get("primary_color"))
	if primary:
		on_primary = clean_color(t.get("primary_text_color")) or readable_text_on(primary)
		accent.update(
			{
				"--primary": primary,
				"--primary-color": primary,
				"--btn-primary": primary,
				"--pui-primary": primary,
				"--pui-on-primary": on_primary,
				"--focus-default": f"0 0 0 2px color-mix(in srgb, {primary} 35%, transparent)",
			}
		)
	accent["--pui-accent"] = clean_color(t.get("accent_color")) or primary or "var(--primary)"
	accent.update(RADIUS.get(t.get("border_radius"), {}))
	if t.get("shadow") in SHADOW:
		accent["--pui-shadow"] = SHADOW[t.get("shadow")]
	if t.get("font_family") in FONTS:
		accent["--font-stack"] = FONTS[t.get("font_family")]

	sidebar_text = clean_color(t.get("sidebar_text_color"))

	return {
		"name": t.get("name") or t.get("theme_name"),
		"label": t.get("theme_name") or t.get("name"),
		"mode": "dark" if t.get("base_mode") == "Dark" else "light",
		"button_style": t.get("button_style") if t.get("button_style") in BUTTON_STYLES else "Solid",
		"form_style": t.get("form_style") if t.get("form_style") in FORM_STYLES else "Clean",
		"has_primary": bool(primary),
		"effect": "glass" if t.get("surface_effect") == "Glass" else "none",
		"palette": palette,
		"accent": accent,
		"sidebar": {
			"text": sidebar_text,
			# what text inside sidebar menus should go back to
			"reset_text": clean_color(t.get("text_color")),
			"reset_heading": clean_color(t.get("heading_color")),
			"reset_muted": clean_color(t.get("muted_text_color")),
			"reset_control": clean_color(t.get("control_bg")),
		}
		if sidebar_text
		else None,
		"custom_css": t.get("custom_css") or "",
		"swatch": {
			"primary": primary,
			"accent": clean_color(t.get("accent_color")),
			"bg": clean_color(t.get("background_color")),
			"surface": clean_color(t.get("surface_color")),
			"sidebar": clean_color(t.get("sidebar_color")),
			"text": clean_color(t.get("text_color")),
		},
	}
