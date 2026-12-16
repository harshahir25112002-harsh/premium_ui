# Copyright (c) 2026, SciQuire and contributors
# For license information, please see license.txt
""""New ..." buttons at the top right of the main module pages.

Exactly these buttons, nothing extra. Each one is shown only when the document type
exists on the site and the user's roles allow creating it. Other pages get no buttons."""

import frappe

ACCOUNTING = ["Journal Entry", "Payment Entry", "Sales Invoice", "Purchase Invoice"]
HR = ["Employee", "Attendance", "Leave Application", "Expense Claim"]

# by workspace name
BY_WORKSPACE = {
	"Selling": ["Quotation", "Sales Order", "Delivery Note", "Sales Invoice"],
	"Buying": ["Material Request", "Purchase Order", "Purchase Receipt", "Purchase Invoice"],
	"Stock": ["Material Request", "Stock Entry", "Delivery Note", "Purchase Receipt"],
	"Accounting": ACCOUNTING,
	"Accounts": ACCOUNTING,
	"Manufacturing": ["BOM", "Work Order", "Job Card"],
	"CRM": ["Lead", "Opportunity", "Customer"],
	"Projects": ["Project", "Task", "Timesheet"],
	"HR": HR,
	"Assets": ["Asset", "Asset Movement"],
	"Quality": ["Quality Inspection"],
}
# module pages whose workspace names differ between versions (e.g. Invoicing, Leaves, Tenure)
BY_MODULE = {"Accounts": ACCOUNTING, "HR": HR}


def _can_create(doctype):
	return bool(frappe.db.exists("DocType", doctype) and frappe.has_permission(doctype, "create"))


@frappe.whitelist()
def get_actions(workspace):
	workspace = str(workspace or "")[:140]
	s = frappe.get_cached_doc("Premium UI Settings")
	if not (s.enabled and s.get("enable_workspace_buttons")):
		return []
	if not workspace or not frappe.db.exists("Workspace", workspace):
		return []
	wanted = BY_WORKSPACE.get(workspace)
	if wanted is None:
		wanted = BY_MODULE.get(frappe.db.get_value("Workspace", workspace, "module"), [])
	out = []
	for dt in wanted:
		try:
			if _can_create(dt):
				out.append({"doctype": dt, "label": frappe._(dt)})
		except Exception:
			continue
	return out
