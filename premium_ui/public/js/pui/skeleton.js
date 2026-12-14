// Premium UI: loading skeletons.
// Most placeholders are styled in CSS (Frappe's own loading elements). Charts use
// the same element for "Loading" and "No Data", so we tag only the loading one.

frappe.provide("premium_ui");

(function () {
	function wrap_chart() {
		const CW = frappe.widget && frappe.widget.widget_factory && frappe.widget.widget_factory.chart;
		if (!CW) return false;
		if (CW.prototype.__pui_skel) return true;
		const original = CW.prototype.setup_container;
		if (typeof original !== "function") return true;
		CW.prototype.setup_container = function (...args) {
			const result = original.apply(this, args);
			try {
				if (this.loading && this.loading.addClass) this.loading.addClass("pui-skel-chart");
			} catch (e) {
				/* skeleton is cosmetic only */
			}
			return result;
		};
		CW.prototype.__pui_skel = true;
		return true;
	}

	// A ready-made skeleton block for our own components.
	premium_ui.skeleton = (cls = "", count = 1) =>
		Array.from({ length: count }, () => `<div class="pui-skel ${cls}"></div>`).join("");

	if (!(premium_ui.is_active && premium_ui.is_active())) return;
	if (!wrap_chart()) $(() => wrap_chart() || setTimeout(wrap_chart, 1000));
})();
