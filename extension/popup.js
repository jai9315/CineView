const DEFAULTS = {
  viewerUrl: "http://localhost:3000/embed",
  autoOpen: false,
};

const viewerEl = document.getElementById("viewer");
const autoEl = document.getElementById("auto");
const openEl = document.getElementById("open");
const statusEl = document.getElementById("status");

chrome.storage.sync.get(DEFAULTS, (v) => {
  viewerEl.value = v.viewerUrl;
  autoEl.checked = !!v.autoOpen;
});

function save() {
  chrome.storage.sync.set({
    viewerUrl: viewerEl.value.trim() || DEFAULTS.viewerUrl,
    autoOpen: autoEl.checked,
  });
}

viewerEl.addEventListener("change", save);
autoEl.addEventListener("change", save);

openEl.addEventListener("click", () => {
  save();
  statusEl.textContent = "";
  chrome.runtime.sendMessage({ type: "CINEVIEW_OPEN_TAB_OVERLAY" }, (res) => {
    if (chrome.runtime.lastError || !res?.ok) {
      statusEl.textContent =
        "Open a seat-layout page (e.g. district.in) and try again.";
      return;
    }
    window.close();
  });
});
