# Copyright (c) 2026, SciQuire and contributors
# For license information, please see license.txt
"""Login captcha.

A distorted number code is drawn on the server; only a random token reaches the
browser, the code itself stays in Redis for 5 minutes. Every password login must
send the token plus the typed code; the check runs in Frappe's `before_login`
hook, before the password is even looked at. A token works once only (pass or
fail), so each wrong try needs a fresh picture.

Off when Premium UI or "Captcha on Login" is off. Emergency switch, if ever
needed: `bench --site <site> set-config premium_ui_disable_captcha 1`.
"""

import base64
import io
import math
import os
import random
import secrets

import frappe
from frappe import _
from frappe.rate_limiter import rate_limit

ALPHABET = "0123456789"  # numbers only
LENGTH = 5
TTL = 300
FONTS = [
	"/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
	"/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf",
	"/usr/share/fonts/truetype/freefont/FreeSansBold.ttf",
]


def is_enabled():
	if frappe.conf.get("premium_ui_disable_captcha"):
		return False
	try:
		s = frappe.get_cached_doc("Premium UI Settings")
		return bool(s.enabled and s.get("enable_login_captcha"))
	except Exception:
		return False


def _key(token):
	return frappe.cache.make_key(f"pui_captcha:{token}")


def _font(size):
	from PIL import ImageFont

	paths = [p for p in FONTS if os.path.exists(p)]
	if paths:
		return ImageFont.truetype(random.choice(paths), size)
	return ImageFont.load_default(size=size)


def _draw(code):
	"""A transparent PNG where only the alpha channel carries the picture.

	The page uses it as a CSS mask over a theme-coloured fill, so the code is always
	drawn in the current theme colours (and changes with the theme) without a new image.
	"""
	from PIL import Image, ImageDraw, ImageFilter

	w, h = 264, 92  # drawn at 2x for sharp edges
	rnd = random.SystemRandom()
	alpha = Image.new("L", (w, h), 0)
	d = ImageDraw.Draw(alpha)
	# light speckles
	for _i in range(140):
		x, y = rnd.randrange(w), rnd.randrange(h)
		d.ellipse([x, y, x + 2, y + 2], fill=rnd.randint(40, 90))
	# digits, each rotated and placed on its own
	step = (w - 30) / len(code)
	for i, ch in enumerate(code):
		font = _font(rnd.randint(64, 72))
		tile = Image.new("L", (80, 92), 0)
		ImageDraw.Draw(tile).text((16, 2), ch, font=font, fill=255)
		tile = tile.rotate(rnd.uniform(-22, 22), resample=Image.BICUBIC)
		alpha.paste(255, (int(12 + i * step + rnd.uniform(-3, 3)) - 8, rnd.randint(-6, 2)), tile)
	# two wavy strike lines through the digits
	for _i in range(2):
		amp, phase, y0, per = rnd.uniform(6, 12), rnd.uniform(0, 6.3), rnd.randint(34, 60), rnd.uniform(18, 30)
		pts = [(x, y0 + amp * math.sin(x / per + phase)) for x in range(0, w + 6, 5)]
		d.line(pts, fill=rnd.randint(150, 200), width=3)
	alpha = alpha.filter(ImageFilter.SMOOTH)
	img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
	img.putalpha(alpha)
	buf = io.BytesIO()
	img.save(buf, format="PNG", optimize=True)
	return "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode()


@frappe.whitelist(allow_guest=True, methods=["POST"])
@rate_limit(limit=40, seconds=60)
def new():
	"""A new captcha picture and its token. {"enabled": False} when captcha is off."""
	if not is_enabled():
		return {"enabled": False}
	code = "".join(secrets.choice(ALPHABET) for _i in range(LENGTH))
	token = secrets.token_urlsafe(24)
	frappe.cache.set(_key(token), code, ex=TTL)
	return {"enabled": True, "token": token, "image": _draw(code), "length": LENGTH}


def _take(token):
	"""Read and delete the code for a token in one step (single use)."""
	raw = frappe.cache.getdel(_key(token))
	return raw.decode() if isinstance(raw, bytes) else raw


def validate_login(login_manager=None):
	"""before_login hook: password logins must pass the captcha."""
	if not is_enabled():
		return
	form = frappe.local.form_dict
	# second step of two-factor login: the first step already passed the captcha
	if form.get("otp") and form.get("tmp_id"):
		return
	token = str(form.get("pui_captcha_token") or "").strip()
	answer = "".join(ch for ch in str(form.get("pui_captcha") or "") if ch.isdigit())
	expected = _take(token) if token and len(token) < 100 else None
	form.pop("pui_captcha", None)
	form.pop("pui_captcha_token", None)
	if not answer:
		_fail(_("Please enter the captcha code."))
	if not expected:
		_fail(_("The captcha has expired. Please try the new code."))
	if not secrets.compare_digest(answer, expected):
		_fail(_("Wrong captcha code. Please try again."))


def _fail(message):
	# No pop-up: the login page shows this text next to the captcha field
	frappe.local.response["pui_captcha_error"] = message
	raise frappe.AuthenticationError(message)
