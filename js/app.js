// Store the public REST API endpoint URL in a constant
const API_URL = "https://script.google.com/macros/s/AKfycbxnwJe-YHrT_h6rOV3gIT-ckG3_StcxN2opK0PgFuDv1r90BUPSNHR-7zQKurdFvQCc/exec";

const noteInput = document.getElementById("note-input");
const saveBtn = document.getElementById("save-btn");
const notesList = document.getElementById("notes-list");

// Load existing notes from the Google Sheet (REST GET)
async function loadNotes(showLoading = true) {
  if (showLoading) notesList.innerHTML = "<li>Loading notes...</li>";
  try {
    const response = await fetch(API_URL);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const notes = await response.json();

    notesList.innerHTML = "";
    for (const n of notes.reverse()) {
      const li = document.createElement("li");
      const strong = document.createElement("strong");
      strong.textContent = `${new Date(n.timestamp).toLocaleString()}: `;
      li.append(strong, document.createTextNode(n.text));
      notesList.appendChild(li);
    }
  } catch (err) {
    if (showLoading) {
      notesList.innerHTML = "";
      const li = document.createElement("li");
      li.textContent = `Error loading notes: ${err.message}`;
      notesList.appendChild(li);
    }
  }
}

// Save a new note to the Google Sheet (REST POST)
async function saveNote() {
  const text = noteInput.value.trim();
  if (!text) return;

  saveBtn.disabled = true;
  try {
    const response = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ note: text })
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    noteInput.value = "";
    await loadNotes(); // Refresh the list with the newly saved note
  } catch (err) {
    alert(`Failed to save: ${err.message}`);
  } finally {
    saveBtn.disabled = false;
  }
}

saveBtn.addEventListener("click", saveNote);
loadNotes(); // Fetch notes immediately when the page opens

const ledgerEntries = document.getElementById("ledger-entries");
const docInput = document.getElementById("doc-input");
const commitDocBtn = document.getElementById("commit-doc-btn");
const docStatus = document.getElementById("doc-status");

let renderedBlockCount = -1;

async function loadLedger(isBackgroundPoll = false) {
  if (!isBackgroundPoll) docStatus.textContent = "Loading ledger...";
  try {
    const res = await fetch(`${API_URL}?type=doc`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const blocks = data.blocks || [];

    // Only re-render DOM when a new permanent block has been added
    if (blocks.length !== renderedBlockCount) {
      ledgerEntries.innerHTML = "";
      for (const b of blocks) {
        const wrapper = document.createElement("div");
        wrapper.className = "ledger-block";

        const meta = document.createElement("div");
        meta.className = "ledger-meta";
        const shortToken = String(b.hash).slice(0, 12);
        const prevShort = String(b.prevHash).slice(0, 8);
        meta.title = `Full SHA-256 Token: ${b.hash}\nPrevious Block: ${b.prevHash}`;
        meta.textContent = `Block #${b.index} • ${new Date(b.timestamp).toLocaleString()} • Token: ${shortToken}… (prev: ${prevShort}…)`;

        const content = document.createElement("div");
        content.className = "ledger-text";
        content.textContent = b.content;

        wrapper.append(meta, content);
        ledgerEntries.appendChild(wrapper);
      }
      renderedBlockCount = blocks.length;
    }

    if (!isBackgroundPoll) docStatus.textContent = `${blocks.length} permanent block(s)`;
  } catch (err) {
    if (!isBackgroundPoll) docStatus.textContent = `Error: ${err.message}`;
  }
}

async function commitBlock() {
  const text = docInput.value.trim();
  if (!text) return;

  commitDocBtn.disabled = true;
  docStatus.textContent = "Minting SHA-256 token & committing...";
  try {
    const res = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ type: "doc", content: text })
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const result = await res.json();

    docInput.value = "";
    await loadLedger(false);
    docStatus.textContent = `Committed Block #${result.index} (${result.hash.slice(0, 10)}…)`;
  } catch (err) {
    docStatus.textContent = `Commit failed: ${err.message}`;
  } finally {
    commitDocBtn.disabled = false;
  }
}

commitDocBtn.addEventListener("click", commitBlock);
loadLedger(false);

// Poll every 5 seconds for newly committed blocks & left-column notes
setInterval(() => {
  if (document.hidden) return;
  loadLedger(true);
  loadNotes(false);
}, 5000);