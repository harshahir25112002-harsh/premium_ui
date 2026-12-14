// Premium UI: modern workspace dashboards.
// Gives number cards and link cards an icon picked from the card title. Every
// card uses the active theme colour (CSS --w-c defaults to the theme primary). Charts and cards are restyled in CSS. Frappe's
// widgets, their menus, filters and edit mode are untouched: we only add one
// small decorative element to each card head.

frappe.provide("premium_ui");

(function () {
	// first matching keyword wins
	const ICONS = [
		[/report|analytic|trend|analysis|summary|ageing|aging|ledger/i, "file-chart-column"],
		[/setting|setup|config|preference/i, "settings"],
		[/tool|utilit|reconcil/i, "wrench"],
		[/serial|batch|barcode|traceab/i, "barcode"],
		[/transaction|entry|transfer|movement/i, "arrow-left-right"],
		[/warehouse/i, "warehouse"],
		[/stock value|valuation|amount|revenue|value|profit|income|expense|balance|cash/i, "coins"],
		[/item|product|catalog|inventory|stock|bundle/i, "package"],
		[/invoice|bill|receipt|payment/i, "receipt"],
		[/order|purchase|buying|procure/i, "shopping-cart"],
		[/sales|selling|sold/i, "trending-up"],
		[/customer|client|contact|lead|crm|partner|people/i, "users"],
		[/supplier|vendor|delivery|shipping|shipment|logistic/i, "truck"],
		[/account|ledger|bank|tax|finance|budget|journal/i, "landmark"],
		[/employee|hr|payroll|attendance|leave|staff/i, "user"],
		[/project|task|timesheet/i, "folder-kanban"],
		[/manufactur|production|work order|bom|foundry/i, "factory"],
		[/quality|inspection/i, "badge-check"],
		[/asset/i, "building-2"],
		[/patient|clinic|health|medical/i, "heart-pulse"],
		[/restaurant|kitchen|menu|table/i, "utensils"],
		[/master|data|record/i, "database"],
		[/count|total|number|active/i, "hash"],
	];

	function icon_for(title, fallback) {
		for (const [re, icon] of ICONS) if (re.test(title)) return icon;
		return fallback;
	}

	function decorate(widget) {
		const $w = widget && widget.widget;
		if (!$w || !$w.length || !premium_ui.feature("modern_workspace")) return;
		const el = $w[0];
		const is_number = el.classList.contains("number-widget-box");
		const is_links = el.classList.contains("links-widget-box");
		const is_chart = el.classList.contains("dashboard-widget-box");
		if (!is_number && !is_links && !is_chart) return;
		const title = String(widget.label || widget.title || widget.name || $w.find(".widget-title").text() || "").trim();
		if (is_chart) return; // chart colours come from chart_theme.js
		const head = el.querySelector(":scope > .widget-head");
		if (!head || head.querySelector(":scope > .pui-w-ic")) return;
		const ic = document.createElement("span");
		ic.className = "pui-w-ic";
		ic.setAttribute("aria-hidden", "true");
		ic.innerHTML = frappe.utils.icon(icon_for(title, is_number ? "activity" : "layers"), "sm");
		head.prepend(ic);
	}

	function wrap(cls) {
		if (!cls || !cls.prototype || Object.prototype.hasOwnProperty.call(cls.prototype, "__pui_ws")) return;
		const original = cls.prototype.make_widget;
		if (typeof original !== "function") return;
		cls.prototype.make_widget = function (...args) {
			const result = original.apply(this, args);
			try {
				decorate(this);
			} catch (e) {
				/* decoration is cosmetic only */
			}
			return result;
		};
		cls.prototype.__pui_ws = true;
	}

	function wrap_all() {
		const f = frappe.widget && frappe.widget.widget_factory;
		if (!f) return false;
		["number_card", "links", "chart"].forEach((k) => wrap(f[k]));
		return true;
	}

	premium_ui.decorate_widget = decorate;

	if (!(premium_ui.is_active && premium_ui.is_active())) return;
	// other apps may swap a widget class after we load (e.g. India Compliance's number
	// card), so wrap now and again once the page is ready
	wrap_all();
	$(() => setTimeout(wrap_all, 0));
})();
