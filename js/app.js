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

let saveTimeout = null;
let isDirty = false;   // True while user has unsaved local edits
let isSaving = false;  // True while POST request is in flight
let lastKnownServerText = "";

// Fetch the latest doc from Google Sheets
async function loadDoc(isBackgroundPoll = false) {
  // Never clobber local typing or an active save during a background poll
  if (isBackgroundPoll && (isDirty || isSaving)) return;

  if (!isBackgroundPoll) docStatus.textContent = "Loading...";
  try {
    const res = await fetch(`${API_URL}?type=doc`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const serverText = data.content || "";

    // Re-check after await in case the user started typing while fetch was in flight
    if (isDirty || isSaving) return;

    // Only update the textarea if the server text actually changed
    if (serverText !== lastKnownServerText) {
      const start = livingDoc.selectionStart;
      const end = livingDoc.selectionEnd;
      const hadFocus = document.activeElement === livingDoc;

      livingDoc.value = serverText;
      lastKnownServerText = serverText;

      // Preserve cursor position if their cursor was resting inside the pad
      if (hadFocus) {
        livingDoc.setSelectionRange(start, end);
      }
    }

    if (!isBackgroundPoll) docStatus.textContent = "All changes saved";
  } catch (err) {
    if (!isBackgroundPoll) {
      docStatus.textContent = `Error loading doc: ${err.message}`;
    }
  }
}

// Debounced auto-save when typing
livingDoc.addEventListener("input", () => {
  isDirty = true;
  docStatus.textContent = "Saving...";
  clearTimeout(saveTimeout);

  saveTimeout = setTimeout(async () => {
    const textToSave = livingDoc.value;
    isSaving = true;
    try {
      const res = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ type: "doc", content: textToSave })
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      lastKnownServerText = textToSave;
      // Only clear dirty flag if user didn't type more characters during the POST
      if (livingDoc.value === textToSave) {
        isDirty = false;
        docStatus.textContent = "All changes saved";
      }
    } catch (err) {
      docStatus.textContent = "Failed to save";
    } finally {
      isSaving = false;
    }
  }, 1000);
});

// Initial load on page open
loadDoc(false);

// Poll every 5 seconds for changes from other visitors (pause when tab is hidden)
setInterval(() => {
  if (document.hidden) return;
  loadDoc(true);
}, 5000);