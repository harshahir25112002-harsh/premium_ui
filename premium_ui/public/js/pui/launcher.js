// App Launcher: full-screen grid of all apps / workspaces from frappe.boot.desktop_icons.
frappe.provide("premium_ui");

(function () {
	const esc = (s) => frappe.utils.escape_html(String(s == null ? "" : s));
	let $overlay = null;

	function icon_html(icon) {
		try {
			const url =
				icon.logo_url ||
				icon.icon_image ||
				(frappe.utils.get_desktop_icon &&
					frappe.utils.get_desktop_icon(icon.label, frappe.boot.desktop_icon_style || "Solid"));
			if (url) return `<img src="${esc(url)}" alt="" loading="lazy">`;
			if (icon.icon) return frappe.utils.icon(icon.icon, "lg");
		} catch (e) {
			/* fall through to initials */
		}
		return `<span class="pui-tile-abbr">${esc(frappe.get_abbr(icon.label))}</span>`;
	}

	function route_for(icon) {
		let route = null;
		try {
			route = frappe.utils.get_route_for_icon(icon);
		} catch (e) {
			route = null;
		}
		if (!route && icon.link_type === "External" && icon.link) route = icon.link;
		if (!route && icon.link_to) route = "/desk/" + frappe.router.slug(icon.link_to);
		return route;
	}

	function go(icon) {
		const route = route_for(icon);
		close();
		if (!route) return;
		if (/^https?:\/\//.test(route)) window.open(route, "_blank", "noopener");
		else frappe.set_route(route);
	}

	function close() {
		if (!$overlay) return;
		$overlay.remove();
		$overlay = null;
		$(document).off("keydown.pui_launcher");
	}

	frappe.router && frappe.router.on("change", close);

	premium_ui.open_launcher = function () {
		if (!premium_ui.feature("app_launcher")) return;
		if ($overlay) return close();
		const icons = (frappe.boot.desktop_icons || []).filter((i) => !i.hidden && i.icon_type !== "Folder");
		const groups = {};
		icons.forEach((i) => {
			const g = i.parent_icon || __("Apps");
			(groups[g] = groups[g] || []).push(i);
		});
		const order = Object.keys(groups).sort((a, b) =>
			a === __("Apps") ? -1 : b === __("Apps") ? 1 : a.localeCompare(b)
		);

		$overlay = $(`
			<div class="pui-launcher" role="dialog" aria-modal="true" aria-label="${esc(__("App Launcher"))}">
				<div class="pui-launcher-inner">
					<div class="pui-launcher-head">
						<div class="pui-launcher-search">
							${frappe.utils.icon("search")}
							<input type="search" placeholder="${esc(__("Search apps and workspaces…"))}" autocomplete="off">
						</div>
						<button class="btn btn-default icon-btn pui-launcher-close" title="${esc(__("Close"))}">${frappe.utils.icon("x")}</button>
					</div>
					<div class="pui-launcher-body">
						${order
							.map(
								(g) => `
							<section class="pui-launcher-group">
								<div class="pui-section-title">${esc(__(g))}</div>
								<div class="pui-launcher-grid">
									${groups[g]
										.map(
											(i) => `
										<button type="button" class="pui-tile" data-label="${esc(i.label)}" data-search="${esc(
												(__(i.label) + " " + i.label + " " + g).toLowerCase()
											)}">
											<span class="pui-tile-icon">${icon_html(i)}</span>
											<span class="pui-tile-label">${esc(__(i.label))}</span>
										</button>`
										)
										.join("")}
								</div>
							</section>`
							)
							.join("")}
						<div class="pui-launcher-empty hide">${esc(__("No matching apps"))}</div>
					</div>
				</div>
			</div>`).appendTo(document.body);

		const by_label = Object.fromEntries(icons.map((i) => [i.label, i]));
		$overlay.on("click", ".pui-tile", function () {
			go(by_label[$(this).attr("data-label")]);
		});
		$overlay.on("click", ".pui-launcher-close", close);
		$overlay.on("click", function (e) {
			if (e.target === this) close();
		});
		const $input = $overlay.find("input");
		$input.on("input", function () {
			const q = this.value.trim().toLowerCase();
			let shown = 0;
			$overlay.find(".pui-tile").each(function () {
				const hit = !q || this.getAttribute("data-search").includes(q);
				this.classList.toggle("hide", !hit);
				shown += hit ? 1 : 0;
			});
			$overlay.find(".pui-launcher-group").each(function () {
				this.classList.toggle("hide", !$(this).find(".pui-tile:not(.hide)").length);
			});
			$overlay.find(".pui-launcher-empty").toggleClass("hide", shown > 0);
		});
		$input.on("keydown", (e) => {
			if (e.key === "Enter") {
				const first = $overlay.find(".pui-tile:not(.hide)").get(0);
				if (first) first.click();
			}
		});
		$(document).on("keydown.pui_launcher", (e) => {
			if (e.key === "Escape") {
				e.stopPropagation();
				close();
			}
		});
		setTimeout(() => $input.trigger("focus"), 30);
	};
})();
