import { api, escape } from "./playground.mjs";
export function mountMemory(root) {
  const call = (memory) => api({ action: "memory", memory });
  const el = (s) => root.querySelector(s);
  let day = "",
    version = 0;
  async function load(options = {}) {
    const n = ++version;
    let r;
    try {
      r = await call({ op: "view", day, ...options });
    } catch {
      root.textContent = "Local memory unavailable. Check Python and SQLite.";
      return;
    }
    if (n !== version) return;
    day = r.day;
    root.innerHTML = `<p>Single-user storage on this computer. Profile, saved facts and chat history persist across restarts. Forgetting a fact leaves the audit log and previous backups intact.</p>
 <div class="pg-layout"><section><h3>User profile</h3>
 <form id="profile">${Object.entries({
   name: "Preferred name",
   role: "Role",
   goals: "Goals",
   preferences: "Response preferences",
 })
   .map(
     ([key, label]) =>
       "<label>" +
       label +
       '<textarea rows="' +
       (key === "name" ? 1 : 2) +
       '" name="' +
       key +
       '" maxlength="500">' +
       escape(r.profile[key]) +
       "</textarea></label>",
   )
   .join("")}
 <button class="primary">Save profile</button></form></section>
 <section><h3>Long-term memory · ${r.facts.length}</h3>
 <form id="fact"><label>Remember a fact or preference<textarea required name="text" maxlength="1000" rows="3"></textarea></label>
 <button class="primary">Remember</button></form>
 <form id="recall"><label>Search by meaning<input required maxlength="500" name="text" placeholder="What do I like to study?"></label><button>Recall</button></form>
 <div role="status" id="matches"></div>
 <div class="facts">${r.facts.map((x) => '<div class="record"><p class="excerpt">' + escape(x.text) + '</p><button data-forget="' + escape(x.id) + '">Forget</button></div>').join("")}</div></section></div>
 <p id="notice" role="status"></p>
 <section><h3>Daily conversation audit</h3><p>Times use this computer’s time zone. Records are kept locally until you remove the database. Resume a conversation and enable context to include its recent turns.</p>
 <div class="row">${[...new Set(r.history.map((h) => h.thread))].map((id) => '<button data-resume="' + escape(id) + '">Resume ' + escape(id.slice(0, 8)) + "</button>").join("")}</div>
 <div class="row"><label>Day<input id="day" type="date" value="${day}"></label>
 <label>Recent activity<select id="recent"><option value="">Choose a day</option>${r.days.map((d) => "<option>" + escape(d) + "</option>").join("")}</select></label>
 <button id="latest">Latest</button><button id="export">Export day · JSON</button></div>
 ${r.project ? '<button id="backup">Back up to Firestore · ' + escape(r.project) + "</button>" : "<p>Firestore backup is off. SQLite is active.</p>"}
 ${r.history.map((h) => '<div class="record"><small>' + escape(h.stamp) + " · " + escape(h.model) + " · thread " + escape(h.thread.slice(0, 8)) + "</small><h3>" + escape(h.kind) + '</h3><p class="excerpt">' + escape(h.text) + "</p></div>").join("") || "<p>No conversations recorded for this day.</p>"}
 ${r.older ? '<button id="older">Older records</button>' : ""}</section><br>`;
    const notice = (t) => (el("#notice").textContent = t);
    root.querySelectorAll("[data-resume]").forEach(
      (b) =>
        (b.onclick = () => {
          sessionStorage.personaThread = b.dataset.resume;
          document.querySelector('aside [data-cmd="page:12"]').click();
        }),
    );
    const save = async (data) => {
      try {
        await load(data);
        notice("Local memory updated.");
      } catch {
        notice("Check memory before retrying.");
      }
    };
    el("#day").onchange = (e) =>
      e.target.value && load({ day: e.target.value });
    el("#recent").onchange = (e) =>
      e.target.value && load({ day: e.target.value });
    el("#latest").onclick = () => load({ day: "" });
    if (r.older) el("#older").onclick = () => load({ before: r.older });
    el("#profile").onsubmit = (e) => {
      e.preventDefault();
      save({
        op: "profile",
        profile: Object.fromEntries(new FormData(e.target)),
      });
    };
    el("#fact").onsubmit = (e) => {
      e.preventDefault();
      save({ op: "remember", text: e.target.elements.text.value });
    };
    el("#recall").onsubmit = async (e) => {
      e.preventDefault();
      const dest = el("#matches");
      try {
        const result = await call({
          op: "recall",
          text: e.target.elements.text.value,
        });
        dest.innerHTML =
          "<p>" +
          escape(result.method) +
          "</p>" +
          (result.facts.map((f) => "<p>" + escape(f) + "</p>").join("") ||
            "No matching facts.");
      } catch {
        dest.textContent = "Recall unavailable.";
      }
    };
    root.querySelectorAll("[data-forget]").forEach(
      (b) =>
        (b.onclick = () => {
          if (
            confirm(
              "Remove this fact from future memory retrieval? Audit records remain.",
            )
          )
            save({ op: "forget", id: b.dataset.forget });
        }),
    );
    el("#export").onclick = async () => {
      try {
        const rows = [];
        let before = null;
        do {
          const result = await call({ op: "view", day: r.day, before });
          rows.unshift(...result.history);
          before = result.older;
        } while (before);
        const link = document.createElement("a");
        link.href = URL.createObjectURL(
          new Blob([JSON.stringify(rows, null, 2)], {
            type: "application/json",
          }),
        );
        link.download = "persona-" + r.day + ".json";
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 10000);
      } catch {
        notice("Export failed.");
      }
    };
    if (r.project)
      el("#backup").onclick = async (e) => {
        if (
          !confirm(
            "Upload your full profile, all saved facts and the " +
              day +
              " audit to " +
              r.project +
              "? Firestore charges may apply.",
          )
        )
          return;
        const button = e.target;
        button.disabled = true;
        try {
          const x = await call({ op: "backup", day, confirm: true });
          notice("Firestore snapshot " + x.snapshot);
        } catch {
          notice("Backup unconfirmed. Local data remains available.");
        } finally {
          button.disabled = false;
        }
      };
  }
  load();
}
