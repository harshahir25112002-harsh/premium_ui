// Sticky notes: private notes in a side panel, optionally linked to the open document.
frappe.provide("premium_ui");

(function () {
	const esc = (s) => frappe.utils.escape_html(String(s == null ? "" : s));
	const COLORS = ["Yellow", "Green", "Blue", "Pink", "Purple", "Gray"];
	let $panel = null;

	function current_doc() {
		const f = window.cur_frm;
		const route = frappe.get_route();
		if (f && !f.is_new() && route[0] === "Form" && route[1] === f.doctype) {
			return { doctype: f.doctype, name: f.doc.name };
		}
		return null;
	}

	function note_html(n) {
		const ref =
			n.reference_doctype && n.reference_name
				? `<a class="pui-note-ref" href="${esc(frappe.utils.get_form_link(n.reference_doctype, n.reference_name))}">${esc(__(n.reference_doctype))}: ${esc(n.reference_name)}</a>`
				: "";
		return `
			<div class="pui-note pui-note-${esc(n.color || "Yellow").toLowerCase()}" data-name="${esc(n.name)}">
				<textarea class="pui-note-text" rows="3" placeholder="${esc(__("Write a note…"))}">${esc(n.content || "")}</textarea>
				<div class="pui-note-foot">
					<div class="pui-note-colors">
						${COLORS.map(
							(c) =>
								`<button type="button" class="pui-dot pui-note-${c.toLowerCase()} ${c === n.color ? "active" : ""}" data-color="${c}" title="${esc(__(c))}"></button>`
						).join("")}
					</div>
					<div class="pui-note-actions">
						<button type="button" class="btn btn-xs btn-default icon-btn pui-note-pin ${n.pinned ? "active" : ""}" title="${esc(__("Pin"))}">${frappe.utils.icon("pin", "xs")}</button>
						<button type="button" class="btn btn-xs btn-default icon-btn pui-note-del" title="${esc(__("Delete"))}">${frappe.utils.icon("trash-2", "xs")}</button>
					</div>
				</div>
				${ref}
			</div>`;
	}

	async function render() {
		if (!$panel) return;
		const doc = current_doc();
		const data = await frappe.xcall("premium_ui.api.get_notes", {
			reference_doctype: doc && doc.doctype,
			reference_name: doc && doc.name,
		});
		const here_names = new Set(data.here.map((n) => n.name));
		const others = data.notes.filter((n) => !here_names.has(n.name));
		const $body = $panel.find(".pui-notes-body").empty();
		if (doc) {
			$body.append(`<div class="pui-section-title">${esc(__("On this document"))}</div>`);
			$body.append(data.here.length ? data.here.map(note_html).join("") : `<p class="text-muted small">${esc(__("No notes on this document yet."))}</p>`);
			$body.append(`<div class="pui-section-title">${esc(__("All my notes"))}</div>`);
		}
		$body.append(others.length ? others.map(note_html).join("") : !doc || !data.here.length ? `<p class="text-muted small">${esc(__("No notes yet. Click Add Note to create one."))}</p>` : "");
		$panel.find(".pui-add-here").toggleClass("hide", !doc);
	}

	async function save(name, values) {
		try {
			await frappe.xcall("premium_ui.api.save_note", Object.assign({ name }, values));
		} catch (e) {
			console.error(e);
		}
	}

	function close() {
		if (!$panel) return;
		$panel.remove();
		$panel = null;
	}

	// Notes are on in the settings and the user's roles allow keeping notes.
	premium_ui.can_use_notes = () =>
		premium_ui.feature("sticky_notes") && !!(frappe.model && frappe.model.can_create("UI Sticky Note"));

	premium_ui.open_notes = function () {
		if (!premium_ui.can_use_notes()) return;
		if ($panel) return close();
		$panel = $(`
			<aside class="pui-notes-panel" aria-label="${esc(__("My Notes"))}">
				<div class="pui-notes-head">
					<div class="pui-notes-title">${frappe.utils.icon("sticky-note")} ${esc(__("My Notes"))}</div>
					<button class="btn btn-default icon-btn pui-notes-close" title="${esc(__("Close"))}">${frappe.utils.icon("x")}</button>
				</div>
				<div class="pui-notes-toolbar">
					<button class="btn btn-primary btn-sm pui-add">${frappe.utils.icon("plus", "xs")} ${esc(__("Add Note"))}</button>
					<button class="btn btn-default btn-sm pui-add-here hide">${esc(__("Add to this document"))}</button>
				</div>
				<div class="pui-notes-body"></div>
			</aside>`).appendTo(document.body);

		$panel.on("click", ".pui-notes-close", close);
		$panel.on("click", ".pui-add, .pui-add-here", async function () {
			const doc = $(this).hasClass("pui-add-here") ? current_doc() : null;
			await frappe.xcall("premium_ui.api.save_note", {
				content: "",
				color: "Yellow",
				reference_doctype: doc && doc.doctype,
				reference_name: doc && doc.name,
			});
			await render();
			$panel.find(".pui-note-text").first().trigger("focus");
		});
		$panel.on("change", ".pui-note-text", function () {
			save($(this).closest(".pui-note").attr("data-name"), { content: this.value });
		});
		$panel.on("click", ".pui-dot", function () {
			const $n = $(this).closest(".pui-note");
			const color = $(this).attr("data-color");
			$n.attr("class", `pui-note pui-note-${color.toLowerCase()}`);
			$n.find(".pui-dot").removeClass("active");
			$(this).addClass("active");
			save($n.attr("data-name"), { color });
		});
		$panel.on("click", ".pui-note-pin", async function () {
			const $n = $(this).closest(".pui-note");
			await save($n.attr("data-name"), { pinned: $(this).hasClass("active") ? 0 : 1 });
			render();
		});
		$panel.on("click", ".pui-note-del", function () {
			const name = $(this).closest(".pui-note").attr("data-name");
			frappe.confirm(__("Delete this note?"), async () => {
				await frappe.xcall("premium_ui.api.delete_note", { name });
				render();
			});
		});
		render();
	};

	// Keep the "On this document" section in sync when navigating with the panel open
	frappe.router && frappe.router.on("change", () => setTimeout(render, 400));
})();
