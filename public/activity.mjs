import { api, escape } from "./playground.mjs";
export async function showActivity(root, trace, details) {
  const read = (args = {}) => api({ action: "activity", ...args });
  let before;
  root.innerHTML =
    "<h3>Permanent local archive</h3><p>Automatic records on this computer · shared by browser profiles · no automatic expiry</p><div></div><button>Load older</button>";
  const list = root.querySelector("div"),
    button = root.querySelector("button");
  async function more() {
    button.disabled = true;
    try {
      const data = await read({ before });
      before = data.older;
      if (!data.rows.length) list.textContent = "No archived activity yet.";
      for (const row of data.rows) {
        const item = document.createElement("div");
        item.className = "item";
        item.innerHTML =
          "<div>" +
          escape(row.label) +
          "<small>" +
          escape(row.category) +
          " · " +
          escape(new Date(row.stamp).toLocaleString()) +
          " · " +
          escape(row.status) +
          '</small></div><div class="row"><button>' +
          (trace ? "Inspect trace" : "Details") +
          "</button>" +
          (row.category === "Workflow" && row.status === "Complete"
            ? '<button data-cmd="archive:' + row.seq + '">Replay</button>'
            : "") +
          "</div>";
        item.querySelector("button").onclick = async () => {
          try {
            const value = await read({ seq: row.seq });
            details(trace ? value.payload.events || value.payload : value);
          } catch {
            details("Could not open record.");
          }
        };
        list.append(item);
      }
      button.hidden = !before;
    } catch {
      button.textContent = "Retry archive";
    } finally {
      button.disabled = false;
    }
  }
  button.onclick = more;
  await more();
}
