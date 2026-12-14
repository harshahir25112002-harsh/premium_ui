# Copyright (c) 2026, SciQuire and contributors
# For license information, please see license.txt

import frappe
from frappe import _
from frappe.model.document import Document


def _is_system_sync():
	f = frappe.flags
	return bool(f.in_install or f.in_migrate or f.in_patch or f.in_import or f.pui_syncing_presets)


class UITheme(Document):
	def validate(self):
		if self.is_standard and not _is_system_sync() and not self.is_new():
			frappe.throw(
				_("Standard theme {0} cannot be edited. Use Menu → Duplicate to make your own copy.").format(
					frappe.bold(self.name)
				)
			)
		if self.is_new() and not _is_system_sync():
			# A copy of a standard theme is always a custom theme.
			self.is_standard = 0
		if self.custom_css and "</style" in self.custom_css.lower():
			frappe.throw(_("Custom CSS must not contain a closing style tag."))

	def on_trash(self):
		if self.is_standard and not _is_system_sync():
			frappe.throw(_("Standard themes cannot be deleted. Untick 'Show in Theme Switcher' to hide it."))
		settings = frappe.get_single("Premium UI Settings")
		if settings.default_theme == self.name:
			frappe.throw(_("{0} is the Default Theme in Premium UI Settings. Choose another default first.").format(
				frappe.bold(self.name)
			))
		# Users who picked this theme fall back to the default.
		frappe.db.set_value("UI User Preference", {"theme": self.name}, "theme", None)

	def on_update(self):
		frappe.publish_realtime("premium_ui_theme_updated", {"theme": self.name}, after_commit=True)
