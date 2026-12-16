// Premium UI: login page extras (website side).
// 1. Captcha: a picture code from the server; the typed code and its one-time token
//    are sent with the normal login request and checked on the server before the
//    password (premium_ui.captcha.validate_login). Nothing here can skip that check.
// 2. Showcase panel beside the form (only with "Modern Login Page" on).
// Runs only on the login page; every other website page is left alone.

(function () {
	const ICON = {
		refresh: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/></svg>',
		shield: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>',
		sales: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m22 7-8.5 8.5-5-5L2 17"/><path d="M16 7h6v6"/></svg>',
		stock: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/></svg>',
		accounts: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18M5 21V10M9 21V10M15 21V10M19 21V10M12 3 3 8h18z"/></svg>',
		people: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0M17 4a4 4 0 0 1 0 8M22 21a7 7 0 0 0-4-6.3"/></svg>',
		spark: '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M12 2l1.9 5.6L19.5 9.5l-5.6 1.9L12 17l-1.9-5.6L4.5 9.5l5.6-1.9z"/><path d="M19 14l.9 2.6 2.6.9-2.6.9L19 21l-.9-2.6-2.6-.9 2.6-.9z" opacity=".7"/></svg>',
		capslock: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4 4 12h4v4h8v-4h4z"/><path d="M8 20h8"/></svg>',
		check: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>',
	};
	const t = (s) => (window.__ ? __(s) : s);

	// The login page always uses the system default theme (set on the server in
	// Premium UI Settings), so every user and every logout sees the same page.
	try {
		localStorage.removeItem("pui_login_theme"); // old per-browser copy
	} catch (e) {
		/* storage blocked */
	}

	function on_ready(fn) {
		if (window.frappe && frappe.ready) frappe.ready(fn);
		else if (document.readyState !== "loading") fn();
		else document.addEventListener("DOMContentLoaded", fn);
	}

	// ---------------- captcha ----------------
	const cap = { enabled: false, token: null, length: 4, busy: false, el: null };

	function cap_msg(text) {
		if (!cap.el) return;
		const m = cap.el.querySelector(".pui-captcha-msg");
		m.textContent = text || "";
		cap.el.classList.toggle("is-invalid", !!text);
	}

	function cap_input() {
		return cap.el && cap.el.querySelector("#pui_captcha");
	}

	function refresh_captcha(focus) {
		if (cap.busy) return;
		cap.busy = true;
		cap.token = null;
		if (cap.el) cap.el.classList.add("is-loading");
		frappe.call({
			method: "premium_ui.captcha.new",
			type: "POST",
			callback(r) {
				const d = (r && r.message) || {};
				if (!d.enabled) {
					cap.enabled = false;
					if (cap.el) cap.el.remove();
					cap.el = null;
					return;
				}
				cap.enabled = true;
				cap.token = d.token;
				cap.length = d.length || 4;
				if (!cap.el) build_captcha();
				if (!cap.el) return;
				const ink = cap.el.querySelector(".pui-captcha-ink");
				ink.style.webkitMaskImage = ink.style.maskImage = `url("${d.image}")`;
				ink.classList.remove("is-new");
				void ink.offsetWidth;
				ink.classList.add("is-new");
				cap_input().maxLength = cap.length;
				cap_input().value = "";
				if (focus) cap_input().focus();
			},
			error() {
				if (cap.el) cap_msg(t("Could not load the captcha. Click the refresh button to try again."));
			},
		}).always(() => {
			cap.busy = false;
			if (cap.el) cap.el.classList.remove("is-loading");
		});
	}

	function build_captcha() {
		const pwd = document.getElementById("login_password");
		const group = pwd && pwd.closest(".form-group");
		if (!group) return;
		const el = document.createElement("div");
		el.className = "form-group pui-captcha";
		el.innerHTML = `
			<label class="form-label sr-only" for="pui_captcha">${t("Captcha Code")}</label>
			<div class="pui-captcha-row">
				<div class="pui-captcha-field">
					<input id="pui_captcha" class="form-control" type="text" inputmode="numeric" pattern="[0-9]*"
						autocomplete="off" spellcheck="false" placeholder="${t("Code")}">
					<span class="pui-captcha-icon">${ICON.shield}</span>
				</div>
				<div class="pui-captcha-pic" role="img" aria-label="${t("Captcha Code Picture")}"><span class="pui-captcha-ink"></span></div>
				<button type="button" class="pui-captcha-refresh" title="${t("New Code")}" aria-label="${t("New Code")}">${ICON.refresh}</button>
			</div>
			<div class="pui-captcha-msg" role="alert" aria-live="polite"></div>`;
		group.after(el);
		cap.el = el;
		el.querySelector(".pui-captcha-refresh").addEventListener("click", () => {
			cap_msg("");
			refresh_captcha(true);
		});
		const input = cap_input();
		input.addEventListener("input", () => {
			const v = input.value.replace(/\D/g, "");
			if (v !== input.value) input.value = v;
			if (cap.el.classList.contains("is-invalid")) cap_msg("");
		});
	}

	function server_message(xhr) {
		try {
			const data = xhr && xhr.responseJSON;
			const list = JSON.parse((data && data._server_messages) || "[]");
			return list
				.map((m) => {
					try {
						return JSON.parse(m).message;
					} catch (e) {
						return m;
					}
				})
				.join(" ");
		} catch (e) {
			return "";
		}
	}

	function setup_captcha() {
		if (!window.login || typeof login.call !== "function" || login.call.__pui) return;
		if (!document.getElementById("login_password")) return;
		const original = login.call;
		const wrapped = function (args, callback, url) {
			const is_password_login = args && args.cmd === "login" && args.pwd !== undefined && !args.otp;
			if (!cap.enabled || !is_password_login) return original.apply(this, arguments);

			const input = cap_input();
			const value = ((input && input.value) || "").replace(/\D/g, "");
			const stop = (msg) => {
				cap_msg(msg);
				input && input.focus();
				return $.Deferred().reject().promise();
			};
			if (!value) return stop(t("Please enter the captcha code."));
			if (value.length !== cap.length) return stop(t("The captcha code has {0} digits.").replace("{0}", cap.length));
			if (!cap.token) {
				refresh_captcha(true);
				return stop(t("Loading a new code, please try again."));
			}
			args.pui_captcha = value;
			args.pui_captcha_token = cap.token;
			cap.token = null; // a token works once
			cap_msg("");
			const req = original.call(this, args, callback, url);
			if (req && typeof req.fail === "function") {
				req.fail((xhr) => {
					const msg = (xhr && xhr.responseJSON && xhr.responseJSON.pui_captcha_error) || server_message(xhr);
					const about_captcha = /captcha/i.test(msg);
					refresh_captcha(about_captcha);
					if (about_captcha) {
						// Frappe's handler shows a generic message on the button; show the real one
						setTimeout(() => {
							cap_msg(msg);
							// only the captcha was wrong: don't mark email/password as invalid
							login.set_status(t("Login"));
							document.querySelectorAll(".page-card-body.invalid").forEach((b) => b.classList.remove("invalid"));
							cap_input() && cap_input().focus();
						}, 0);
					}
				});
			}
			if (req && typeof req.done === "function") {
				// two-factor step or a password reset: the token is used up, get a fresh one
				req.done((r) => r && r.message !== "Logged In" && refresh_captcha(false));
			}
			return req;
		};
		wrapped.__pui = true;
		login.call = wrapped;
		refresh_captcha(false);
	}

	// ---------------- showcase panel ----------------
	function css_string(name) {
		const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
		return raw.replace(/^["']|["']$/g, "");
	}

	function build_showcase() {
		if (document.querySelector(".pui-login-showcase")) return;
		const tagline = css_string("--pui-login-tagline");
		const panel = document.createElement("aside");
		panel.className = "pui-login-showcase";
		panel.setAttribute("aria-hidden", "true");
		const mini = (vals) => vals.map((h, i) => `<span style="--h:${h}%;--i:${i}"></span>`).join("");
		const kpi = (label, trend, vals, icon) => `
			<div class="pui-sc-kpi">
				<div class="pui-sc-kpi-top"><i>${icon}</i><span>${label}</span></div>
				<div class="pui-sc-kpi-row"><b>${trend}</b><div class="pui-sc-mini">${mini(vals)}</div></div>
			</div>`;
		panel.innerHTML = `
			<div class="pui-sc-aurora"><span></span><span></span><span></span></div>
			<div class="pui-sc-grid"></div>
			<div class="pui-sc-rings"><span></span><span></span></div>
			<div class="pui-sc-inner">
				<div class="pui-sc-eyebrow"><span class="pui-sc-dot"></span>${t("Your Business Workspace")}</div>
				<div class="pui-sc-copy">
					<h2>${t("Everything Your Business Runs On.")} <em>${t("One Beautiful Place.")}</em></h2>
					<p>${tagline ? frappe.utils.escape_html(tagline) : t("Sales, stock, accounts and people, always in sync and ready when you are.")}</p>
				</div>
				<div class="pui-sc-stage">
					<div class="pui-sc-window">
						<div class="pui-sc-bar"><i></i><i></i><i></i><span></span></div>
						<div class="pui-sc-kpis">
							${kpi(t("Revenue"), "+18%", [30, 45, 38, 60, 52, 75, 88], ICON.sales)}
							${kpi(t("Orders"), "+9%", [50, 40, 58, 46, 62, 55, 70], ICON.stock)}
							${kpi(t("Collections"), "+24%", [20, 35, 30, 48, 58, 66, 80], ICON.accounts)}
						</div>
						<div class="pui-sc-body">
							<div class="pui-sc-area">
								<div class="pui-sc-label">${t("Performance")}</div>
								<svg viewBox="0 0 320 120" preserveAspectRatio="none">
									<defs><linearGradient id="pui-sc-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" class="pui-sc-stop-a"/><stop offset="1" class="pui-sc-stop-b"/></linearGradient></defs>
									<path class="fill" d="M0 92 C30 86 50 70 80 74 S130 46 160 54 S215 26 245 34 S295 12 320 16 V120 H0Z"/>
									<path class="line" d="M0 92 C30 86 50 70 80 74 S130 46 160 54 S215 26 245 34 S295 12 320 16"/>
									<path class="line2" d="M0 104 C40 100 60 92 95 94 S150 80 185 84 S250 66 320 60"/>
								</svg>
							</div>
							<div class="pui-sc-goal">
								<div class="pui-sc-label">${t("Monthly Goal")}</div>
								<svg viewBox="0 0 80 80"><circle class="track" cx="40" cy="40" r="32"/><circle class="value" cx="40" cy="40" r="32"/></svg>
								<b>72%</b>
							</div>
						</div>
					</div>
					<div class="pui-sc-chip pui-sc-chip-1"><i>${ICON.check}</i><div><b>${t("Invoice Paid")}</b><small>${t("Just Now")}</small></div></div>
					<div class="pui-sc-chip pui-sc-chip-2"><i>${ICON.stock}</i><div><b>${t("Stock Updated")}</b><small>${t("2 Min Ago")}</small></div></div>
					<div class="pui-sc-chip pui-sc-chip-3"><i>${ICON.people}</i><div><b>${t("New Customer")}</b><small>${t("5 Min Ago")}</small></div></div>
				</div>
				<div class="pui-sc-foot">
					<ul class="pui-sc-features">
						<li><i>${ICON.sales}</i>${t("Selling")}</li>
						<li><i>${ICON.stock}</i>${t("Stock")}</li>
						<li><i>${ICON.accounts}</i>${t("Accounting")}</li>
						<li><i>${ICON.people}</i>${t("People")}</li>
					</ul>
					<span class="pui-sc-secure">${ICON.shield}${t("Secure Sign-In")}</span>
				</div>
			</div>`;
		document.body.appendChild(panel);
		document.body.classList.add("pui-login-split");

		// form side: welcome line above the title, arrow on the login button
		const head = document.querySelector(".for-login .page-card-head");
		if (head && !head.querySelector(".pui-welcome")) {
			const w = document.createElement("div");
			w.className = "pui-welcome";
			w.innerHTML = `<span class="pui-welcome-text"></span><i class="pui-welcome-ic" aria-hidden="true">${ICON.spark}</i>`;
			w.querySelector(".pui-welcome-text").textContent = t("Welcome Back");
			const h4 = head.querySelector("h4");
			h4 ? h4.before(w) : head.append(w);
		}
		const btn = document.querySelector(".for-login .btn-login:not(.btn-ldap-login)");
		if (btn && !btn.dataset.puiArrow) {
			btn.dataset.puiArrow = "1";
			btn.classList.add("pui-btn-arrow");
		}
	}

	// Caps Lock warning under the password field
	function setup_capslock() {
		const pwd = document.querySelector(".for-login #login_password");
		if (!pwd || pwd.dataset.puiCaps) return;
		pwd.dataset.puiCaps = "1";
		const note = document.createElement("div");
		note.className = "pui-capslock";
		note.hidden = true;
		note.innerHTML = `${ICON.capslock}<span></span>`;
		note.querySelector("span").textContent = t("Caps Lock Is On");
		(pwd.closest(".form-group") || pwd.parentElement).append(note);
		const check = (e) => {
			if (e && e.getModifierState) note.hidden = !e.getModifierState("CapsLock");
		};
		pwd.addEventListener("keydown", check);
		pwd.addEventListener("keyup", check);
		pwd.addEventListener("blur", () => (note.hidden = true));
	}

	on_ready(() => {
		if (!document.getElementById("page-login") && !document.querySelector(".for-login")) return;
		try {
			setup_captcha();
		} catch (e) {
			console.error("Premium UI: captcha setup failed", e);
		}
		if (document.body.classList.contains("pui-login")) {
			try {
				setup_capslock();
			} catch (e) {
				/* optional */
			}
			try {
				build_showcase();
			} catch (e) {
				/* decoration only */
			}
		}
	});
})();
