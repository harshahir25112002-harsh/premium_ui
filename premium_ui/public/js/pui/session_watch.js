// Premium UI: open the login page by itself when the session expires.
//
// Frappe ends a session after the idle time set in System Settings > Session Expiry, but
// the desk only notices on the next click. This watcher keeps the time of the last server
// request (shared by all open tabs) and, once the expiry time has passed, asks the server
// once: if the session is really gone, Frappe's own redirect_to_login() opens the login
// page (it brings the user back to the same page after signing in). If another tab kept
// the session alive, nothing happens. The check only runs after the expiry time, so it
// never keeps an idle session alive. Off with "Open Login Page when Session Expires".

frappe.provide("premium_ui");

(function () {
	const KEY = "pui_last_server_request";
	const GRACE = 15 * 1000; // a little after the server's own expiry
	const EVERY = 30 * 1000;
	let mine = Date.now();
	let checking = false;
	let timer = null;

	const expiry_ms = () => {
		const s = premium_ui.get_state && premium_ui.get_state();
		return ((s && s.session_expiry) || 0) * 1000;
	};
	const on = () => premium_ui.feature && premium_ui.feature("session_redirect") && expiry_ms() > 0;

	function touch() {
		mine = Date.now();
		try {
			localStorage.setItem(KEY, String(mine));
		} catch (e) {
			/* storage blocked: this tab only */
		}
	}
	function last() {
		let shared = 0;
		try {
			shared = Number(localStorage.getItem(KEY)) || 0;
		} catch (e) {
			/* ignore */
		}
		return Math.max(mine, shared);
	}

	async function check() {
		if (checking || !on()) return;
		if (Date.now() < last() + expiry_ms() + GRACE) return;
		checking = true;
		try {
			const r = await fetch("/api/method/frappe.auth.get_logged_user", {
				headers: { Accept: "application/json", "X-Frappe-CSRF-Token": frappe.csrf_token },
				credentials: "same-origin",
			});
			let user = null;
			if (r.ok) {
				try {
					user = (await r.json()).message;
				} catch (e) {
					user = null;
				}
			}
			if (r.ok && user && user !== "Guest") {
				touch(); // still signed in (another tab was active)
			} else if (r.status === 401 || r.status === 403 || (r.ok && (!user || user === "Guest"))) {
				clearInterval(timer);
				if (frappe.app && typeof frappe.app.redirect_to_login === "function") frappe.app.redirect_to_login();
				else window.location.href = "/login";
			}
			// other answers (server restarting, offline): try again on the next tick
		} catch (e) {
			/* offline: try again later */
		} finally {
			checking = false;
		}
	}

	// every finished desk request counts as activity, as it does on the server
	$(document).ajaxComplete((e, xhr) => {
		if (xhr && xhr.status >= 200 && xhr.status < 400) touch();
	});
	timer = setInterval(check, EVERY);
	// waking a laptop or coming back to the tab: check at once
	document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && check());
	premium_ui._session_check = check;
})();
