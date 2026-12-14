# Copyright (c) 2026, SciQuire and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document


class PremiumUISettings(Document):
	def validate(self):
		if self.lock_theme and not self.default_theme:
			frappe.throw(frappe._("Select a Default Theme before locking it for everyone."))
