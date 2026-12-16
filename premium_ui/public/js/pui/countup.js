// Premium UI: numbers on dashboard number cards count up when they come into view.
// The animation always ends on Frappe's exact formatted text, so the value shown
// is never changed; only the way it appears. Off with "Smooth Animations" or
// when the user's system asks for reduced motion.

frappe.provide("premium_ui");

(function () {
	const DURATION = 1100;
	const reduce = () => window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
	const ease = (t) => 1 - Math.pow(1 - t, 3);

	function format_info() {
		try {
			const fmt = (frappe.boot.sysdefaults && frappe.boot.sysdefaults.number_format) || "#,###.##";
			const info = get_number_format_info(fmt);
			return { decimal: info.decimal_str || ".", group: info.group_sep || "," };
		} catch (e) {
			return { decimal: ".", group: "," };
		}
	}

	// Split "₹ 2,02,220.50 K" into prefix / number / suffix.
	function parse(text) {
		const m = text.match(/\d[\d.,٫٬ ' ]*\d|\d/);
		if (!m) return null;
		const token = m[0].replace(/[\s ]+$/, "");
		const { decimal, group } = format_info();
		const parts = token.split(decimal);
		if (parts.length > 2) return null;
		const int_part = parts[0].split(group).join("").replace(/[\s '٬]/g, "");
		const dec_part = parts[1] || "";
		if (!/^\d+$/.test(int_part) || (dec_part && !/^\d+$/.test(dec_part))) return null;
		const value = parseFloat(int_part + (dec_part ? "." + dec_part : ""));
		if (!isFinite(value)) return null;
		return {
			prefix: text.slice(0, m.index),
			suffix: text.slice(m.index + token.length),
			value,
			decimals: dec_part.length,
			grouped: token.includes(group),
		};
	}

	function render(p, v) {
		let s;
		try {
			s = p.grouped ? format_number(v, null, p.decimals) : v.toFixed(p.decimals);
		} catch (e) {
			s = v.toFixed(p.decimals);
		}
		return p.prefix + s + p.suffix;
	}

	function animate(el) {
		const final_text = el.textContent;
		const p = parse(final_text.trim() === final_text ? final_text : final_text);
		if (!p || p.value === 0) return;
		const start = performance.now();
		el.classList.add("pui-counting");
		function frame(now) {
			if (!el.isConnected || el.dataset.puiFinal !== final_text) return;
			const t = Math.min(1, (now - start) / DURATION);
			if (t < 1) {
				el.textContent = render(p, p.value * ease(t));
				requestAnimationFrame(frame);
			} else {
				el.textContent = final_text; // exact original text
				el.classList.remove("pui-counting");
			}
		}
		el.dataset.puiFinal = final_text;
		el.textContent = render(p, 0);
		requestAnimationFrame(frame);
	}

	const io =
		"IntersectionObserver" in window
			? new IntersectionObserver(
					(entries) => {
						entries.forEach((e) => {
							if (!e.isIntersecting) return;
							io.unobserve(e.target);
							animate(e.target);
						});
					},
					{ threshold: 0.4 }
			  )
			: null;

	premium_ui.count_up = function (el) {
		if (!el || !premium_ui.feature("count_up") || reduce()) return;
		if (io) io.observe(el);
		else animate(el);
	};

	function wrap() {
		const NC = frappe.widget && frappe.widget.widget_factory && frappe.widget.widget_factory.number_card;
		if (!NC) return false;
		if (NC.prototype.__pui_wrapped) return true;
		const original = NC.prototype.render_number;
		if (typeof original !== "function") return true; // renamed in a later Frappe: skip, never break cards
		NC.prototype.render_number = function (...args) {
			const result = original.apply(this, args);
			try {
				premium_ui.count_up(this.body && $(this.body).find(".number")[0]);
			} catch (e) {
				console.warn("Premium UI: count-up skipped", e);
			}
			return result;
		};
		NC.prototype.__pui_wrapped = true;
		return true;
	}

	// Frappe keeps visited pages in memory, so returning to a workspace or dashboard
	// shows the old numbers without rendering them again. Replay the count-up for the
	// numbers on the page being shown (only ones that already finished animating).
	function replay() {
		const page = frappe.container && frappe.container.page;
		if (!page || !premium_ui.feature("count_up") || reduce()) return;
		page.querySelectorAll("[data-pui-final]").forEach((el) => {
			if (el.classList.contains("pui-counting") || el.textContent !== el.dataset.puiFinal) return;
			delete el.dataset.puiFinal;
			premium_ui.count_up(el);
		});
	}

	if (!(premium_ui.is_active && premium_ui.is_active())) return;
	if (!wrap()) $(() => wrap() || setTimeout(wrap, 1000));
	frappe.router && frappe.router.on("change", () => setTimeout(replay, 200));
})();
