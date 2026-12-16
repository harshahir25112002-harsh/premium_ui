// Premium UI: theme-coloured charts everywhere.
// Every Frappe chart (workspace and dashboard charts, report charts, list "group by"
// charts, form dashboards and heatmaps) is created through frappe.Chart. We wrap that
// one constructor and hand it colours built from the active theme, so all chart types
// (bar, line, pie, donut, percentage, heatmap) and charts added later match the theme
// with no setup. Nothing is fixed: when the theme changes, charts already on screen
// (and ones on pages kept in memory, when shown again) are recoloured live.
// With Premium UI off or Modern Dashboards disabled, charts are untouched.

frappe.provide("premium_ui");

(function () {
	const Original = frappe.Chart;
	if (typeof Original !== "function" || Original.__pui_chart) return;

	let cache = null;

	// resolve a CSS colour expression to [r, g, b]
	function resolve(expr) {
		const el = document.createElement("span");
		el.style.cssText = `position:absolute;visibility:hidden;color:${expr}`;
		document.body.appendChild(el);
		const c = getComputedStyle(el).color || "";
		el.remove();
		const n = (c.match(/[\d.]+/g) || []).map(Number);
		if (c.startsWith("color(")) return n.slice(0, 3).map((v) => Math.round(v * 255));
		return n.length >= 3 ? n.slice(0, 3) : null;
	}

	const hex = (rgb) => "#" + rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
	const blend = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t); // t = share of b
	const close = (a, b) => a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) < 40;

	function palette() {
		if (cache) return cache;
		const p = resolve("var(--pui-primary, var(--primary))") || [79, 70, 229];
		const a = resolve("var(--pui-accent, var(--pui-primary, var(--primary)))") || p;
		const bg = resolve("var(--card-bg, var(--fg-color))") || [255, 255, 255];
		const W = [255, 255, 255];
		const K = [0, 0, 0];
		const mono = close(p, a);
		const series = mono
			? [p, blend(p, K, 0.3), blend(p, W, 0.35), blend(p, K, 0.5), blend(p, W, 0.6), blend(p, K, 0.15), blend(p, W, 0.2), blend(p, K, 0.65), blend(p, W, 0.75)]
			: [p, a, blend(p, a, 0.5), blend(p, K, 0.3), blend(a, W, 0.35), blend(p, W, 0.45), blend(a, K, 0.3), blend(blend(p, a, 0.5), W, 0.4), blend(p, K, 0.5)];
		cache = {
			series: series.map(hex),
			// heatmap: empty cell, then light to full theme colour
			heat: [0.06, 0.3, 0.55, 0.8, 1].map((t) => hex(blend(bg, p, t))),
		};
		return cache;
	}

	function enabled() {
		return !!(premium_ui.is_active && premium_ui.is_active() && premium_ui.feature && premium_ui.feature("chart_colors"));
	}

	function themed(options) {
		if (!options || typeof options !== "object" || !enabled()) return options;
		try {
			const pal = palette();
			return Object.assign({}, options, { colors: options.type === "heatmap" ? pal.heat : pal.series });
		} catch (e) {
			return options;
		}
	}

	// live charts, so a theme change can recolour them without a page refresh
	let charts = [];
	let generation = 0;

	function remember(chart) {
		if (!chart || typeof chart.draw !== "function") return;
		chart.__pui_gen = generation;
		charts.push(typeof WeakRef === "function" ? new WeakRef(chart) : { deref: () => chart });
	}

	// Swap old theme colours for new ones on the chart's own elements (bars, lines, dots,
	// slices, gradients, legend). No redraw, so Frappe Charts' own state is never disturbed;
	// chart.colors is updated too, so any later redraw keeps the new colours.
	const norm = (c) => {
		const m = String(c || "").trim().toLowerCase();
		if (/^#[0-9a-f]{6}$/.test(m)) return m;
		const n = m.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)/);
		return n ? hex([+n[1], +n[2], +n[3]]) : m;
	};
	function recolour(chart) {
		chart.__pui_gen = generation;
		if (!enabled() || !Array.isArray(chart.colors)) return;
		const pal = palette();
		const next = chart.type === "heatmap" ? pal.heat : pal.series;
		const map = new Map();
		chart.colors.forEach((c, i) => next[i] && map.set(norm(c), next[i]));
		if (!map.size) return;
		chart.colors = chart.colors.map((c) => map.get(norm(c)) || c);
		chart.parent.querySelectorAll("[fill],[stroke],[stop-color],[style]").forEach((el) => {
			["fill", "stroke", "stop-color"].forEach((attr) => {
				const v = el.getAttribute(attr);
				if (v && map.has(norm(v))) el.setAttribute(attr, map.get(norm(v)));
			});
			const st = el.style;
			if (st) {
				["background", "backgroundColor", "fill", "stroke", "stopColor"].forEach((k) => {
					if (st[k] && map.has(norm(st[k]))) st[k] = map.get(norm(st[k]));
				});
			}
		});
	}

	// recolour charts that are on screen and still use an older theme
	function refresh() {
		charts = charts.filter((ref) => {
			const chart = ref.deref();
			if (!chart || !chart.parent) return false;
			// replaced by a newer chart in the same place (Frappe re-renders some charts): forget it
			if (chart.svg && !chart.parent.contains(chart.svg)) return false;
			if (!chart.parent.isConnected) return true; // page kept in memory; recolour when shown
			if (chart.__pui_gen !== generation && chart.parent.offsetParent !== null) {
				try {
					recolour(chart);
				} catch (e) {
					chart.__pui_gen = generation; // never retry a chart that refuses
				}
			}
			return true;
		});
	}

	function PuiChart(element, options) {
		let opts = options;
		try {
			opts = themed(options);
		} catch (e) {
			/* colouring is optional: draw with Frappe's own colours */
		}
		const chart = new Original(element, opts);
		try {
			remember(chart);
		} catch (e) {
			/* tracking is optional */
		}
		return chart;
	}
	PuiChart.prototype = Original.prototype;
	Object.setPrototypeOf(PuiChart, Original); // keep static members
	PuiChart.__pui_chart = true;
	frappe.Chart = PuiChart;

	premium_ui.chart_colors = () => palette();
	$(document).on("pui-theme-applied", () => {
		cache = null;
		generation++;
		setTimeout(refresh, 60);
	});
	frappe.router && frappe.router.on("change", () => setTimeout(refresh, 250));
})();
