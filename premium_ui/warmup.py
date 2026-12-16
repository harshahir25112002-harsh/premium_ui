# Copyright (c) 2026, SciQuire and contributors
# For license information, please see license.txt
"""Faster first sign-in after a cache clear.

When the site cache is cleared (bench clear-cache, migrate, updates), Frappe's own boot
has to rebuild the details of every DocType named in the sidebars the first time a
user signs in, which can take several seconds. This background job loads them again
right after the clear, so the first sign-in is as quick as any other.

Read-only: it only reads DocType details into Frappe's normal cache. Nothing is
changed, and it never blocks or breaks clear-cache.
"""

import frappe

JOB_ID = "premium_ui_cache_warmup"


def on_clear_cache():
	"""clear_cache hook: queue the warm-up (once, even if the cache is cleared many times)."""
	try:
		if frappe.flags.in_install or frappe.flags.in_uninstall or frappe.flags.in_test:
			return
		frappe.enqueue(
			"premium_ui.warmup.run",
			queue="long",
			job_id=JOB_ID,
			deduplicate=True,
			enqueue_after_commit=False,
		)
	except Exception:
		pass  # queue not running: nothing is lost, Frappe builds it on first use


def run():
	try:
		doctypes = set(
			frappe.get_all(
				"Workspace Sidebar Item",
				filters={"link_type": "DocType", "link_to": ["is", "set"]},
				pluck="link_to",
			)
		)
	except Exception:
		return
	for dt in sorted(doctypes):
		try:
			frappe.get_meta(dt)
		except Exception:
			pass
