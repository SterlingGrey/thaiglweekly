(() => {
  const service = "https://thai-gl-weekly-premium.se-1a1.workers.dev/echoes";
  const rules = [
    "Talk about the shows and the article.",
    "Nothing about anyone’s private life or dating rumours.",
    "No attacks on the actresses or on other fans.",
  ];
  const element = (tag, text, attributes = {}) => {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    return node;
  };
  function field(form, tag, name, label, attributes) {
    const field = element(tag, null, { name, ...attributes });
    const wrapper = element("label", label);
    wrapper.append(field);
    form.append(wrapper);
    return field;
  }

  function echoForm(endpoint, parentId) {
    const form = element("form", null, { class: "feature-echoes__form" });
    field(form, "input", "name", "Name", { type: "text", maxlength: "60", autocomplete: "name", required: "" });
    field(form, "input", "email", "Email (optional, never displayed)", { type: "email", maxlength: "254", autocomplete: "email" });
    const trap = element("div", null, { hidden: "", "aria-hidden": "true" });
    field(trap, "input", "website", "Website", { type: "text", tabindex: "-1", autocomplete: "off" });
    form.append(trap);
    field(form, "textarea", "note", parentId ? "Your reply" : "Your echo", { rows: "4", maxlength: "1200", required: "" });
    const button = element("button", parentId ? "Submit reply" : "Submit echo", { type: "submit" });
    const status = element("p", null, { class: "feature-echoes__feedback", role: "status", "aria-live": "polite" });
    form.append(button, status);
    form.addEventListener("submit", async event => {
      event.preventDefault();
      if (button.disabled) return;
      button.disabled = true;
      status.textContent = "Submitting…";
      try {
        const response = await fetch(endpoint, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...Object.fromEntries(new FormData(form)), parentId }),
        });
        const data = await response.json();
        if (!response.ok) {
          status.textContent = data.error || "Could not submit. Please try again.";
          return;
        }
        form.reset();
        status.textContent = "Thank you. Your submission is held for review.";
      } catch {
        status.textContent = "Could not submit. Your text is still here. Please try again.";
      } finally {
        button.disabled = false;
      }
    });
    return form;
  }

  function bubble(echo) {
    const item = element("li", null, { class: "feature-echoes__bubble" });
    const meta = element("p", null, { class: "feature-echoes__meta" });
    const date = new Date(echo.createdAt);
    meta.append(
      element("strong", echo.name),
      element("time", date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }), { datetime: date.toISOString() }),
    );
    if (echo.official) meta.append(element("span", "Official reply", { class: "feature-echoes__official" }));
    item.append(meta, element("p", echo.note, { class: "feature-echoes__note" }));
    return item;
  }

  function thread(echo, endpoint, headingId) {
    const item = bubble(echo);
    const replyId = `${headingId}-reply-${echo.id}`;
    const reply = element("button", "Reply", { type: "button", "aria-expanded": "false", "aria-controls": replyId });
    const replyForm = echoForm(endpoint, echo.id);
    replyForm.hidden = true;
    replyForm.id = replyId;
    reply.addEventListener("click", () => {
      replyForm.hidden = !replyForm.hidden;
      reply.setAttribute("aria-expanded", String(!replyForm.hidden));
      if (!replyForm.hidden) replyForm.elements.note.focus();
    });
    item.append(reply, replyForm);
    if (echo.replies.length) {
      const replies = element("ul", null, { class: "feature-echoes__replies", "aria-label": "Replies" });
      replies.append(...echo.replies.map(bubble));
      item.append(replies);
    }
    return item;
  }

  async function mount(root, idx) {
    const article = root.dataset.featureEchoes;
    if (!article) return;
    const endpoint = new URL(service);
    endpoint.searchParams.set("article", article);
    const list = element("ul", null, { class: "feature-echoes__thread", "aria-label": "Published echoes" });
    const headingId = `feature-echoes-${idx}-title`;
    const more = element("button", "Load earlier echoes", { type: "button", hidden: "" });
    const status = element("p", null, { class: "feature-echoes__feedback", role: "status" });
    let next;
    async function load(before) {
      const url = new URL(endpoint);
      if (before) url.searchParams.set("before", before);
      const response = await fetch(url);
      if (!response.ok) throw new Error("Echoes are unavailable");
      const page = await response.json();
      list.append(...page.threads.map(echo => thread(echo, endpoint, headingId)));
      next = page.next;
      more.hidden = !next;
      if (!before && !page.threads.length) status.textContent = "No published echoes yet.";
    }
    try { await load(); } catch { return; } // Keep the article’s current form available.
    more.addEventListener("click", async () => {
      more.disabled = true;
      try { await load(next); status.textContent = ""; } catch { status.textContent = "Could not load earlier echoes."; }
      finally { more.disabled = false; }
    });
    const box = element("section", null, { class: "feature-echoes", "aria-labelledby": headingId });
    const rulesList = element("ul", null, { class: "feature-echoes__rules" });
    rulesList.append(...rules.map(rule => element("li", rule)));
    const help = element("p", "Echoes and replies appear after review. ", { class: "feature-echoes__help" });
    help.append(element("a", "Echoes privacy", { href: "/privacy.html#feature-echoes-privacy" }));
    box.append(element("h2", "Leave an echo", { id: headingId }), rulesList, echoForm(endpoint, null), help, status, list, more);
    root.replaceChildren(box);
  }

  document.querySelectorAll("[data-feature-echoes]").forEach((root, idx) => { void mount(root, idx); });
})();
