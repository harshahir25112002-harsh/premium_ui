app_name = "premium_ui"
app_title = "Premium UI"
app_publisher = "SciQuire"
app_description = "Premium theme and UI customisation for Frappe v16"
app_email = "info@sciquire.com"
app_license = "mit"

required_apps = ["frappe"]

# Desk assets (one CSS + one JS bundle; nothing is loaded on website pages)
# the second one is tiny and per user: paints Frappe's loading screen in the theme colours
app_include_css = ["premium_ui.bundle.css", "/api/method/premium_ui.api.splash_css"]
app_include_js = ["premium_ui.bundle.js"]

# Login page styling (scoped to body.pui-login, added only when enabled)
web_include_css = ["premium_ui_web.bundle.css"]
web_include_js = ["premium_ui_web.bundle.js"]

# login captcha (checked before the password; off with the setting)
before_login = ["premium_ui.captcha.validate_login"]
# welcome screen once after sign-in (a 2-minute cookie read by the desk)
on_login = ["premium_ui.website.mark_welcome"]
# after a cache clear, load DocType details again in the background (quicker first sign-in)
clear_cache = ["premium_ui.warmup.on_clear_cache"]
update_website_context = ["premium_ui.website.update_website_context"]

# Theme state is delivered with boot so it applies before the desk renders
extend_bootinfo = "premium_ui.api.extend_bootinfo"

# No entries in the sidebar user menu: "Premium Theme" (administrators) and "My Notes"
# live only in the Desktop's avatar menu (premium_ui/public/js/pui/desktop.js).
# An empty list lets Frappe's navbar sync remove the entries older versions added.
standard_navbar_items = []

has_permission = {"UI Sticky Note": "premium_ui.premium_ui.doctype.ui_sticky_note.ui_sticky_note.has_permission"}
permission_query_conditions = {
	"UI Sticky Note": "premium_ui.premium_ui.doctype.ui_sticky_note.ui_sticky_note.get_permission_query_conditions"
}

before_install = "premium_ui.install.before_install"
after_install = "premium_ui.install.after_install"
after_migrate = ["premium_ui.install.after_migrate"]
before_uninstall = "premium_ui.install.before_uninstall"
