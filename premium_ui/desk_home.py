# Copyright (c) 2026, SciQuire and contributors
# For license information, please see license.txt
"""Data for the modern Desktop: the Today strip and Recently Opened.

Everything goes through frappe.get_list / frappe.has_permission, so users only
ever see figures and documents they are allowed to read. Cards whose doctype
does not exist on the site (e.g. ERPNext not installed) are simply skipped.
"""

import frappe
from frappe import _
from frappe.utils import nowdate

CACHE_SECONDS = 60


def _feature_on():
	s = frappe.get_cached_doc("Premium UI Settings")
	return bool(s.enabled and s.get("enable_modern_desktop"))


def _company():
	company = frappe.defaults.get_user_default("Company") or frappe.db.get_single_value(
		"Global Defaults", "default_company"
	)
	if not company and frappe.db.exists("DocType", "Company"):
		company = frappe.db.get_value("Company", {}, "name", order_by="creation asc")
	return company


def _aggregate(doctype, filters, sum_field=None):
	if not frappe.db.exists("DocType", doctype) or not frappe.has_permission(doctype, "read"):
		return None
	fields = [{"COUNT": "name", "as": "n"}]
	if sum_field:
		fields.append({"SUM": sum_field, "as": "total"})
	row = frappe.get_list(doctype, filters=filters, fields=fields)
	row = row[0] if row else {}
	return {"count": row.get("n") or 0, "total": float(row.get("total") or 0)}


def _build_stats():
	company = _company()
	if not company:
		return {"company": None, "cards": []}
	currency = frappe.get_cached_value("Company", company, "default_currency")
	today = nowdate()
	cards = []

	def add(key, label, icon, color, doctype, filters, sum_field=None, route_options=None, value="total", caption=None):
		data = _aggregate(doctype, filters, sum_field)
		if data is None:
			return
		cards.append(
			{
				"key": key,
				"label": label,
				"icon": icon,
				"color": color,
				"value": data[value],
				"is_currency": value == "total",
				"count": data["count"],
				"caption": caption.format(data["count"]) if caption else "",
				"doctype": doctype,
				"route_options": route_options or {},
			}
		)

	add(
		"sales_today", _("Today's Sales"), "trending-up", "green", "Sales Invoice",
		{"company": company, "docstatus": 1, "posting_date": today, "is_return": 0},
		"base_grand_total",
		{"company": company, "docstatus": 1, "posting_date": today},
		caption=_("{0} invoices today"),
	)
	add(
		"to_collect", _("To Collect"), "hand-coins", "orange", "Sales Invoice",
		{"company": company, "docstatus": 1, "outstanding_amount": [">", 0]},
		"base_outstanding_amount" if frappe.get_meta("Sales Invoice").has_field("base_outstanding_amount") else "outstanding_amount",
		{"company": company, "docstatus": 1, "outstanding_amount": [">", 0]},
		caption=_("{0} unpaid invoices"),
	)
	add(
		"open_orders", _("Open Sales Orders"), "shopping-bag", "blue", "Sales Order",
		{"company": company, "docstatus": 1, "status": ["in", ["To Deliver and Bill", "To Bill", "To Deliver"]]},
		None,
		{"company": company, "docstatus": 1, "status": ["in", ["To Deliver and Bill", "To Bill", "To Deliver"]]},
		value="count",
		caption=_("waiting to deliver or bill"),
	)
	add(
		"to_pay", _("To Pay"), "wallet", "purple", "Purchase Invoice",
		{"company": company, "docstatus": 1, "outstanding_amount": [">", 0]},
		"base_outstanding_amount" if frappe.get_meta("Purchase Invoice").has_field("base_outstanding_amount") else "outstanding_amount",
		{"company": company, "docstatus": 1, "outstanding_amount": [">", 0]},
		caption=_("{0} bills due"),
	)
	return {"company": company, "currency": currency, "cards": cards}


@frappe.whitelist()
def get_today_stats():
	if frappe.session.user == "Guest" or not _feature_on():
		return {"cards": []}
	key = f"pui_today::{frappe.session.user}"
	cached = frappe.cache.get_value(key)
	if cached:
		return cached
	try:
		data = _build_stats()
	except Exception:
		frappe.log_error(title="Premium UI: Today strip failed")
		data = {"cards": []}
	frappe.cache.set_value(key, data, expires_in_sec=CACHE_SECONDS)
	return data


@frappe.whitelist()
def get_recent(items=None):
	"""items: [{doctype, name}] remembered by the browser. Returns only documents
	that still exist and that the user may read, with their current title."""
	if frappe.session.user == "Guest" or not _feature_on():
		return []
	items = frappe.parse_json(items) if isinstance(items, str) else (items or [])
	out, seen = [], set()
	for it in items[:30]:
		if not isinstance(it, dict):
			continue
		doctype, name = it.get("doctype"), it.get("name")
		# a damaged entry in the browser's list is skipped, never breaks the panel
		if not isinstance(doctype, str) or not isinstance(name, (str, int)) or not doctype or name in ("", None):
			continue
		name = str(name)
		if (doctype, name) in seen:
			continue
		seen.add((doctype, name))
		try:
			if not frappe.db.exists("DocType", doctype) or not frappe.db.exists(doctype, name):
				continue
			if not frappe.has_permission(doctype, "read", doc=name):
				continue
			meta = frappe.get_meta(doctype)
			fields = ["name", "modified"]
			title_field = meta.get_title_field()
			if title_field and title_field != "name" and meta.has_field(title_field):
				fields.append(title_field)
			if meta.has_field("status"):
				fields.append("status")
			row = frappe.db.get_value(doctype, name, fields, as_dict=True) or {}
			title = row.get(title_field) if title_field else None
			out.append(
				{
					"doctype": doctype,
					"name": name,
					"title": str(title) if title and str(title) != name else "",
					"status": row.get("status") or "",
					"modified": str(row.get("modified") or ""),
				}
			)
		except Exception:
			continue
		if len(out) >= 10:  # the Desktop shows the last 10 opened
			break
	return out
