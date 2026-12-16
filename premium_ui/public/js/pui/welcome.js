// Premium UI: welcome screen, shown once right after sign-in.
// The server sets a short-lived "pui_welcome" cookie on login (premium_ui.website.mark_welcome);
// it is removed here at once, so refreshing the desk never shows the screen again.
// Pure CSS animation, under a second; the desk loads underneath at the same time.

frappe.provide("premium_ui");

(function () {
	if (!/(?:^|;\s*)pui_welcome=1/.test(document.cookie)) return;
	document.cookie = "pui_welcome=; Max-Age=0; path=/";
	if (!(premium_ui.feature && premium_ui.feature("welcome_screen"))) return;
	if (!document.body) return;

	const esc = (s) => frappe.utils.escape_html(String(s == null ? "" : s));
	const boot = frappe.boot || {};
	const logo = boot.app_logo_url || "/assets/frappe/images/frappe-framework-logo.svg";
	const me = (boot.user && boot.user.name) || frappe.session.user;
	const info = (boot.user_info && boot.user_info[me]) || {};
	const full = (boot.user && boot.user.first_name) || info.fullname || "";
	const first = (String(full).trim().split(/\s+/)[0] || "").replace(/^./, (c) => c.toLocaleUpperCase());
	const company = (boot.sysdefaults && boot.sysdefaults.company) || "";
	const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

	const el = document.createElement("div");
	el.className = "pui-welcome-screen";
	el.setAttribute("role", "status");
	el.innerHTML = `
		<div class="pui-ws-glow" aria-hidden="true"></div>
		<div class="pui-ws-rings" aria-hidden="true"><i></i><i></i><i></i></div>
		<div class="pui-ws-center">
			<div class="pui-ws-logo"><img src="${esc(logo)}" alt=""></div>
			<div class="pui-ws-hello">${esc(first ? __("Welcome, {0}", [first]) : __("Welcome"))}</div>
			${company ? `<div class="pui-ws-company">${esc(company)}</div>` : ""}
			<div class="pui-ws-bar" aria-hidden="true"><span></span></div>
		</div>`;
	document.body.appendChild(el);

	let closed = false;
	const close = () => {
		if (closed) return;
		closed = true;
		el.classList.add("is-leaving");
		setTimeout(() => el.remove(), 300);
	};
	// short and sweet: the animation plays in full, then the desk (already drawn underneath) shows
	setTimeout(close, reduce ? 300 : 850);
	el.addEventListener("click", close, { once: true });
})();
