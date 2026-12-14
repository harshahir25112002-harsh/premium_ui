app_name = "premium_ui"
app_title = "Premium UI"
app_publisher = "SciQuire"
app_description = "Premium theme and UI customisation for Frappe v16"
app_email = "info@sciquire.com"
app_license = "mit"

required_apps = ["frappe"]

# Desk assets (one CSS + one JS bundle; nothing is loaded on website pages)
app_include_css = ["premium_ui.bundle.css"]
app_include_js = ["premium_ui.bundle.js"]

# Login page styling (scoped to body.pui-login, added only when enabled)
web_include_css = ["premium_ui_web.bundle.css"]
web_include_js = ["premium_ui_web.bundle.js"]

# login captcha (checked before the password; off with the setting)
before_login = ["premium_ui.captcha.validate_login"]
update_website_context = ["premium_ui.website.update_website_context"]

# Theme state is delivered with boot so it applies before the desk renders
extend_bootinfo = "premium_ui.api.extend_bootinfo"

# "Premium Theme" entry in the user menu (Frappe's standard mechanism)
standard_navbar_items = [
	{
		"item_label": "Premium Theme",
		"item_type": "Action",
		"action": "premium_ui.open_theme_switcher()",
		"is_standard": 1,
		"icon": "palette",
		"condition": "eval: !!(window.premium_ui && premium_ui.is_active())",
	},
	{
		"item_label": "App Launcher",
		"item_type": "Action",
		"action": "premium_ui.open_launcher()",
		"is_standard": 1,
		"icon": "layout-grid",
		"condition": "eval: !!(window.premium_ui && premium_ui.feature('app_launcher'))",
	},
	{
		"item_label": "My Notes",
		"item_type": "Action",
		"action": "premium_ui.open_notes()",
		"is_standard": 1,
		"icon": "sticky-note",
		"condition": "eval: !!(window.premium_ui && premium_ui.feature('sticky_notes'))",
	},
	{
		"item_label": "Language",
		"item_type": "Action",
		"action": "premium_ui.open_language()",
		"is_standard": 1,
		"icon": "languages",
		"condition": "eval: !!(window.premium_ui && premium_ui.feature('language_switcher'))",
	},
]

has_permission = {"UI Sticky Note": "premium_ui.premium_ui.doctype.ui_sticky_note.ui_sticky_note.has_permission"}
permission_query_conditions = {
	"UI Sticky Note": "premium_ui.premium_ui.doctype.ui_sticky_note.ui_sticky_note.get_permission_query_conditions"
}

before_install = "premium_ui.install.before_install"
after_install = "premium_ui.install.after_install"
after_migrate = ["premium_ui.install.after_migrate"]
before_uninstall = "premium_ui.install.before_uninstall"
