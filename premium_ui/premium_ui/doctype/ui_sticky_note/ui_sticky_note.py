# Copyright (c) 2026, SciQuire and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document


class UIStickyNote(Document):
	pass


def has_permission(doc, ptype=None, user=None):
	"""Notes are private: only their owner can see or change them."""
	user = user or frappe.session.user
	return doc.owner == user


def get_permission_query_conditions(user=None):
	user = user or frappe.session.user
	return f"`tabUI Sticky Note`.`owner` = {frappe.db.escape(user)}"
