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


def _hex(rgb):
	return "#" + "".join(f"{max(0, min(255, round(c))):02x}" for c in rgb)


def luminance(hex_color):
	def channel(c):
		c = c / 255
		return c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4

	r, g, b = (channel(c) for c in _rgb(hex_color))
	return 0.2126 * r + 0.7152 * g + 0.0722 * b


def contrast(a, b):
	"""WCAG contrast ratio between two hex colours (1 to 21)."""
	la, lb = luminance(a), luminance(b)
	return (max(la, lb) + 0.05) / (min(la, lb) + 0.05)


def mix(a, b, weight_a):
	"""Blend two hex colours; weight_a is a's share (0 to 1)."""
	ra, rb = _rgb(a), _rgb(b)
	return _hex(x * weight_a + y * (1 - weight_a) for x, y in zip(ra, rb))


def readable(color, backgrounds, target=4.5):
	"""Nudge a colour darker (on light backgrounds) or lighter (on dark ones) until it reaches
	the target contrast on every background. Keeps the hue, so the theme still looks the same."""
	backgrounds = [b for b in backgrounds if b]
	if not backgrounds:
		return color
	dark_bg = sum(luminance(b) for b in backgrounds) / len(backgrounds) < 0.18
	toward = "#ffffff" if dark_bg else "#000000"
	out = color
	for step in range(0, 101, 4):
		out = mix(toward, color, step / 100)
		if min(contrast(out, b) for b in backgrounds) >= target:
			return out
	return out


def readable_text_on(hex_color):
	"""White or near-black text, whichever is easier to read on the colour."""
	return "#ffffff" if contrast("#ffffff", hex_color) >= contrast("#111827", hex_color) else "#111827"


# Frappe's own base colours, used when a theme leaves them empty.
FRAPPE_BASE = {
	"light": {"bg": "#f8f8f8", "surface": "#ffffff", "sidebar": "#f8f8f8"},
	"dark": {"bg": "#171717", "surface": "#1c1c1c", "sidebar": "#171717"},
}


def readable_colours(t, mode):
	"""Every theme colour that carries text, adjusted so it can always be read.
	Returns (fixed palette fields, primary info)."""
	base = FRAPPE_BASE[mode]
	bg = clean_color(t.get("background_color")) or base["bg"]
	surface = clean_color(t.get("surface_color")) or base["surface"]
	sidebar = clean_color(t.get("sidebar_color")) or bg
	grounds = [bg, surface]
	fixed = {}
	for field, target in (("heading_color", 7), ("text_color", 7), ("muted_text_color", 4.6)):
		c = clean_color(t.get(field))
		if c:
			fixed[field] = readable(c, grounds + ([sidebar] if not clean_color(t.get("sidebar_text_color")) else []), target)
	st = clean_color(t.get("sidebar_text_color"))
	if st:
		# muted sidebar text is this colour at 70%, so aim high
		fixed["sidebar_text_color"] = readable(st, [sidebar], 8)

	primary = clean_color(t.get("primary_color"))
	if not primary:
		return fixed, None
	if mode == "light":
		ink = readable(primary, ["#ffffff", surface, bg], 4.5)
		fill = ink
	else:
		ink = readable(primary, [surface, bg], 4.5)
		fill = primary
	on = clean_color(t.get("primary_text_color"))
	if not on or contrast(on, fill) < 4.5:
		on = readable_text_on(fill)
		if contrast(on, fill) < 4.5:
			fill = readable(fill, ["#ffffff"], 4.5)
			on = "#ffffff"
	# active menu item: primary-coloured text on a light tint of the primary
	if st:
		strong = readable(ink, [surface, bg], 4.6)  # coloured sidebar uses its own text colour
	else:
		pill = mix(primary, sidebar, 0.16)
		strong = readable(ink, [pill, sidebar, surface], 4.6)
	return fixed, {"brand": primary, "ink": ink, "fill": fill, "on": on, "strong": strong}


def build_payload(theme):
	"""theme: UI Theme document or dict. Returns a JSON-safe dict."""
	from frappe.model.document import Document

	t = theme.as_dict() if isinstance(theme, Document) else frappe._dict(theme)
	mode = "dark" if t.get("base_mode") == "Dark" else "light"
	fixed, pc = readable_colours(t, mode)

	palette = {}
	for field, var_names in PALETTE_VARS.items():
		c = fixed.get(field) or clean_color(t.get(field))
		if c:
			for v in var_names:
				palette[v] = c

	accent = {}
	primary = clean_color(t.get("primary_color"))
	if pc:
		# ink: primary as text / links (readable on the page); fill: behind on-primary text
		accent.update(
			{
				"--primary": pc["ink"],
				"--primary-color": pc["ink"],
				"--btn-primary": pc["fill"],
				"--pui-primary": pc["ink"],
				"--pui-fill": pc["fill"],
				"--pui-brand": pc["brand"],
				"--pui-primary-strong": pc["strong"],
				"--pui-on-primary": pc["on"],
				"--focus-default": f"0 0 0 2px color-mix(in srgb, {pc['brand']} 35%, transparent)",
			}
		)
	# One colour family only: the "accent" is a lighter (light themes) or deeper (dark themes)
	# shade of the theme's own colour, never a second hue.
	if pc:
		accent["--pui-accent"] = mix(pc["brand"], "#ffffff" if mode == "light" else "#000000", 0.78)
	else:
		accent["--pui-accent"] = "var(--primary)"
	accent.update(RADIUS.get(t.get("border_radius"), {}))
	if t.get("shadow") in SHADOW:
		accent["--pui-shadow"] = SHADOW[t.get("shadow")]
	if t.get("font_family") in FONTS:
		accent["--font-stack"] = FONTS[t.get("font_family")]

	sidebar_text = fixed.get("sidebar_text_color") or clean_color(t.get("sidebar_text_color"))

	return {
		"name": t.get("name") or t.get("theme_name"),
		"label": t.get("theme_name") or t.get("name"),
		"mode": mode,
		"button_style": t.get("button_style") if t.get("button_style") in BUTTON_STYLES else "Solid",
		"form_style": t.get("form_style") if t.get("form_style") in FORM_STYLES else "Clean",
		"has_primary": bool(primary),
		"effect": "glass" if t.get("surface_effect") == "Glass" else "none",
		"palette": palette,
		"accent": accent,
		"sidebar": {
			"text": sidebar_text,
			# what text inside sidebar menus should go back to
			"reset_text": fixed.get("text_color") or clean_color(t.get("text_color")),
			"reset_heading": fixed.get("heading_color") or clean_color(t.get("heading_color")),
			"reset_muted": fixed.get("muted_text_color") or clean_color(t.get("muted_text_color")),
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
