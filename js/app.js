// Store the public REST API endpoint URL in a constant
const API_URL = "https://script.google.com/macros/s/AKfycbxnwJe-YHrT_h6rOV3gIT-ckG3_StcxN2opK0PgFuDv1r90BUPSNHR-7zQKurdFvQCc/exec";

const noteInput = document.getElementById("note-input");
const saveBtn = document.getElementById("save-btn");
const notesList = document.getElementById("notes-list");

// Load existing notes from the Google Sheet (REST GET)
async function loadNotes() {
  notesList.innerHTML = "<li>Loading notes...</li>";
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
    notesList.innerHTML = "";
    const li = document.createElement("li");
    li.textContent = `Error loading notes: ${err.message}`;
    notesList.appendChild(li);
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

const livingDoc = document.getElementById("living-doc");
const docStatus = document.getElementById("doc-status");
let saveTimeout;

async function loadDoc() {
  docStatus.textContent = "Loading...";
  try {
    const res = await fetch(`${API_URL}?type=doc`);
    const data = await res.json();
    livingDoc.value = data.content || "";
    docStatus.textContent = "All changes saved";
  } catch (err) {
    docStatus.textContent = `Error loading doc: ${err.message}`;
  }
}

livingDoc.addEventListener("input", () => {
  docStatus.textContent = "Saving...";
  clearTimeout(saveTimeout);
  saveTimeout = setTimeout(async () => {
    try {
      await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ type: "doc", content: livingDoc.value })
      });
      docStatus.textContent = "All changes saved";
    } catch (err) {
      docStatus.textContent = "Failed to save";
    }
  }, 1000);
});

loadDoc();