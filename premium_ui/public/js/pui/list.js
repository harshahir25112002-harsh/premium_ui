// Advanced list + Grid (card) view.
// Grid view restyles Frappe's own list rows as cards, so clicking, selection,
// bulk actions, filters, sorting and paging all keep using Frappe's code.

frappe.provide("premium_ui");

(function () {
	const KEY = (dt) => `pui_grid:${dt}`;
	const is_grid = (dt) => {
		try {
			return localStorage.getItem(KEY(dt)) === "1";
		} catch (e) {
			return false;
		}
	};
	const set_grid = (dt, on) => {
		try {
			on ? localStorage.setItem(KEY(dt), "1") : localStorage.removeItem(KEY(dt));
		} catch (e) {
			/* private mode: ignore */
		}
	};

	// Copy header labels onto each row's columns so cards can show "Label: value"
	function label_columns(lv) {
		const labels = lv.$result
			.find(".list-row-head .list-header-subject")
			.first()
			.children(".list-row-col")
			.map((i, el) => $(el).text().trim())
			.get();
		lv.$result.find(".list-row-container > .list-row > .level-left").each((_, left) => {
			$(left)
				.children(".list-row-col")
				.each((i, col) => {
					if (i > 0 && labels[i]) col.setAttribute("data-pui-label", labels[i]);
				});
		});
	}

	// Picture (or initials) at the top of each card when the DocType has an image field
	function add_media(lv) {
		const field = lv.meta && lv.meta.image_field;
		if (!field) return;
		lv.$result.find(".list-row-container > .list-row").each((i, row) => {
			const doc = lv.data[i];
			if (!doc || row.querySelector(".pui-card-media")) return;
			const el = document.createElement("div");
			el.className = "pui-card-media";
			const src = doc[field];
			if (src) {
				el.style.backgroundImage = `url("${encodeURI(src)}")`;
			} else {
				el.classList.add("pui-media-empty");
				el.textContent = frappe.get_abbr(String(doc[lv.meta.title_field] || doc.name || ""));
			}
			row.prepend(el);
		});
	}

	function apply(lv) {
		const on = premium_ui.feature("grid_view") && is_grid(lv.doctype);
		const $list = lv.$result.closest(".frappe-list");
		$list.toggleClass("pui-grid", on);
		if (lv._pui_toggle) {
			lv._pui_toggle
				.html(frappe.utils.icon(on ? "list" : "layout-grid"))
				.attr("aria-pressed", on ? "true" : "false");
		}
		if (on) {
			label_columns(lv);
			add_media(lv);
		}
	}

	function ensure_toggle(lv) {
		if (lv._pui_toggle || !lv.page || !lv.page.add_action_icon) return;
		lv._pui_toggle = lv.page.add_action_icon(
			"layout-grid",
			() => {
				set_grid(lv.doctype, !is_grid(lv.doctype));
				apply(lv);
			},
			"pui-grid-toggle",
			__("Switch between List and Grid view")
		);
	}

	premium_ui.enhance_list = function (lv) {
		if (!lv || lv.view_name !== "List" || !premium_ui.is_active()) return;
		if (premium_ui.feature("grid_view")) ensure_toggle(lv);
		apply(lv);
	};

	const LV = frappe.views && frappe.views.ListView;
	if (LV && LV.prototype && typeof LV.prototype.render === "function" && !LV.prototype.__pui_wrapped) {
		const original_render = LV.prototype.render;
		LV.prototype.render = function (...args) {
			const result = original_render.apply(this, args);
			try {
				premium_ui.enhance_list(this);
			} catch (e) {
				console.warn("Premium UI: list enhancement skipped", e);
			}
			return result;
		};
		LV.prototype.__pui_wrapped = true;
	}
})();
