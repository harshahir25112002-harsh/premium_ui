// Premium UI: "New ..." buttons at the top right of every workspace (module page).
// The list comes from premium_ui.workspace_actions.get_actions (only document types the
// user may create). Buttons live in our own box inside Frappe's page-actions area, so
// Frappe's own buttons (Edit, Save, ...) are never touched. Off with "Modern Dashboards".

frappe.provide("premium_ui");

(function () {
	const esc = (s) => frappe.utils.escape_html(String(s == null ? "" : s));
	const cache = {}; // workspace -> promise of its buttons (one request each)

	// the address is always current; Frappe's own page object can lag a moment behind
	function current_workspace() {
		const r = frappe.get_route ? frappe.get_route() : [];
		if (r[0] === "Workspaces") return (r[1] === "private" ? r[2] : r[1]) || null;
		const ws = frappe.workspace && frappe.workspace._page;
		return r[0] === undefined && ws && ws.name ? ws.name : null;
	}

	function actions_box() {
		const wrap = frappe.workspace && frappe.workspace.page && frappe.workspace.page.wrapper;
		const area = wrap && $(wrap).find(".page-head .page-actions").get(0);
		if (!area) return null;
		let box = area.querySelector(":scope > .pui-ws-actions");
		if (!box) {
			box = document.createElement("div");
			box.className = "pui-ws-actions";
			area.prepend(box);
		}
		return box;
	}

	function draw(box, list) {
		box.innerHTML = list
			.map(
				(a, i) => `<button type="button" class="btn btn-sm ${i === 0 ? "btn-primary" : "btn-default"} pui-ws-new"
					data-doctype="${esc(a.doctype)}" title="${esc(__("New {0}", [a.label]))}">
					${frappe.utils.icon("plus", "xs")}<span>${esc(a.label)}</span></button>`
			)
			.join("");
		box.hidden = !list.length;
	}

	async function render() {
		const box = actions_box();
		if (!box) return;
		const name = current_workspace();
		const on = premium_ui.feature("workspace_buttons");
		// in edit mode Frappe shows its own Save / Discard there: stay out of the way
		const editing = frappe.workspace && frappe.workspace.is_read_only === false;
		if (!on || !name || editing) {
			box.hidden = true;
			box.dataset.ws = "";
			return;
		}
		if (box.dataset.ws === name) return; // already drawn for this page
		if (!cache[name]) {
			cache[name] = frappe
				.xcall("premium_ui.workspace_actions.get_actions", { workspace: name })
				.catch(() => []);
		}
		const list = await cache[name];
		if (current_workspace() !== name) return; // the user already moved on
		box.dataset.ws = name;
		draw(box, list || []);
	}

	function schedule() {
		setTimeout(() => render().catch(() => {}), 0);
	}

	premium_ui.render_workspace_actions = schedule;

	if (!(premium_ui.is_active && premium_ui.is_active())) return;

	$(document).on("click", ".pui-ws-actions .pui-ws-new", function () {
		const dt = this.dataset.doctype;
		if (dt) frappe.new_doc(dt);
	});

	// draw after Frappe shows a workspace (wrapped only if the method exists)
	const WS = frappe.views && frappe.views.Workspace;
	if (WS && WS.prototype && typeof WS.prototype.show_page === "function" && !WS.prototype.__pui_actions) {
		const original = WS.prototype.show_page;
		WS.prototype.show_page = function (...args) {
			const result = original.apply(this, args);
			Promise.resolve(result).finally(schedule);
			return result;
		};
		WS.prototype.__pui_actions = true;
	}
	frappe.router &&
		frappe.router.on("change", () => {
			setTimeout(schedule, 150);
			setTimeout(schedule, 700); // slow pages: draw again once Frappe has finished
		});
	$(document).on("pui-theme-applied", () => {
		const box = actions_box();
		if (box) box.dataset.ws = "";
		schedule();
	});
})();
