// Language switcher (user menu → Language). RTL is handled by Frappe automatically.
frappe.provide("premium_ui");

premium_ui.open_language = async function () {
	if (!premium_ui.feature("language_switcher")) return;
	const data = await frappe.xcall("premium_ui.api.get_languages");
	const esc = (s) => frappe.utils.escape_html(String(s == null ? "" : s));
	const d = new frappe.ui.Dialog({
		title: __("Language"),
		fields: [
			{ fieldtype: "Data", fieldname: "q", placeholder: __("Search languages…") },
			{ fieldtype: "HTML", fieldname: "list" },
		],
	});
	const render = (q) => {
		q = (q || "").toLowerCase();
		const items = data.languages.filter((l) => !q || `${l.language_name} ${l.name}`.toLowerCase().includes(q));
		d.fields_dict.list.$wrapper.html(`
			<div class="pui-lang-list">
				${items
					.map(
						(l) => `
					<button type="button" class="pui-lang ${l.name === data.current ? "active" : ""}" data-lang="${esc(l.name)}">
						<span>${esc(l.language_name)}</span><span class="text-muted">${esc(l.name)}</span>
					</button>`
					)
					.join("")}
			</div>`);
	};
	render();
	d.fields_dict.q.$input.on("input", function () {
		render(this.value);
	});
	d.$wrapper.on("click", ".pui-lang", async function () {
		const lang = $(this).attr("data-lang");
		if (lang === data.current) return d.hide();
		await frappe.xcall("premium_ui.api.set_my_language", { language: lang });
		frappe.show_alert({ message: __("Language changed. Reloading…"), indicator: "green" });
		setTimeout(() => window.location.reload(), 500);
	});
	d.show();
};
