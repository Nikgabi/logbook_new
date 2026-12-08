import { db } from "./db.js";
import { getCurrentUser } from "./auth.js";
import { fillFields, clearFields, enterEditMode, exitEditMode } from "./edithelper.js";

// ─── Badge χρώμα ανά κατηγορία ──────────────────────────────────────────────
const categoryBadgeColor = {
   "Επιστημονικό":       "bg-primary",
   "Ερευνητικό":         "bg-success",
   "Εκπαιδευτικό":       "bg-info text-dark",
   "Καλύτερη εργασία":   "bg-warning text-dark",
   "Poster":             "bg-secondary",
   "Διάλεξη":            "bg-primary",
   "Υποτροφία":          "bg-success",
   "Τιμητική διάκριση":  "bg-danger",
   "Άλλο":               "bg-secondary"
};

const positionIcon = {
   "1ο": "🥇", "2ο": "🥈", "3ο": "🥉",
   "Τιμητικό": "🏅", "Άλλο": "🎖️"
};

// ─── EDIT STATE ──────────────────────────────────────────────────────────────
// null → νέα εγγραφή (add) · id → επεξεργασία υπάρχουσας (update)
let editingAwardId = null;

const AWARD_MAP = {
   title:       "awardTitle",
   category:    "awardCategory",
   organizer:   "awardOrganizer",
   date:        "awardDate",
   position:    "awardPosition",
   description: "awardDescription",
};

// ─── SAVE / UPDATE AWARD ─────────────────────────────────────────────────────
export async function saveAward() {

   const user = getCurrentUser();
   if (!user) { alert("Πρέπει να συνδεθείτε"); return; }

   const title = document.getElementById("awardTitle").value.trim();
   if (!title) { alert("Παρακαλώ συμπληρώστε τον τίτλο του βραβείου."); return; }

   const file = document.getElementById("awardAttachment").files[0] || null;

   const data = {
      uid:         user.uid,
      title,
      category:    document.getElementById("awardCategory").value,
      organizer:   document.getElementById("awardOrganizer").value.trim(),
      date:        document.getElementById("awardDate").value,
      position:    document.getElementById("awardPosition").value,
      description: document.getElementById("awardDescription").value.trim(),
   };

   if (editingAwardId) {
      if (file) data.attachment = file;      // αλλιώς μένει το παλιό αρχείο
      await db.awards.update(editingAwardId, data);
      alert("Το βραβείο ενημερώθηκε!");
   } else {
      data.attachment = file;
      data.createdAt  = new Date().toISOString();
      await db.awards.add(data);
      alert("Το βραβείο αποθηκεύτηκε!");
   }

   clearAwardForm();
   await loadAwards();
}

// ─── EDIT AWARD — γεμίζει τη φόρμα ───────────────────────────────────────────
export async function editAward(id) {
   const item = await db.awards.get(id);
   if (!item) return;

   editingAwardId = id;
   clearFields(["awardAttachment"]);
   fillFields(AWARD_MAP, item);

   enterEditMode({
      saveBtnId:   "saveAwardBtn",
      cancelBtnId: "cancelEditAwardBtn",
      onCancel:    cancelEditAward,
      updateLabel: "Ενημέρωση Βραβείου",
      formId:      "awardsForm",
      hints:       item.attachment ? ["awardAttachment"] : [],
   });
}

// ─── CANCEL EDIT ─────────────────────────────────────────────────────────────
export function cancelEditAward() {
   clearAwardForm();
}

// ─── LOAD AWARDS ─────────────────────────────────────────────────────────────
export async function loadAwards() {

   const user = getCurrentUser();
   if (!user) { document.getElementById("awardsList").innerHTML = ""; return; }

   const search = document.getElementById("awardSearchInput").value.toLowerCase();

   const items = await db.awards
      .where("uid").equals(user.uid)
      .reverse()
      .sortBy("createdAt");

   let html = "";

   for (const item of items) {

      const combined = `
         ${item.title} ${item.category} ${item.organizer}
         ${item.position} ${item.description}
      `.toLowerCase();

      if (!combined.includes(search)) continue;

      const icon = positionIcon[item.position] || "🎖️";

      html += `
      <div class="card border mb-3 p-3">
         <div class="d-flex justify-content-between align-items-start flex-wrap gap-2">
            <div class="flex-grow-1">

               <div class="d-flex align-items-center gap-2 mb-2 flex-wrap">
                  <span class="badge ${categoryBadgeColor[item.category] || 'bg-secondary'} badge-type">
                     ${item.category || "—"}
                  </span>
                  ${item.position ? `
                  <span class="badge bg-light text-dark border badge-type">
                     ${icon} ${item.position} Βραβείο
                  </span>` : ""}
               </div>

               <h5 class="mb-1">${item.title}</h5>

               ${item.organizer ? `<div class="text-muted mb-1">${item.organizer}</div>` : ""}

               ${item.date ? `<div class="mb-1"><b>Ημερομηνία:</b> ${item.date}</div>` : ""}

               ${item.description ? `<p class="text-muted mt-2 mb-2">${item.description}</p>` : ""}

               <div class="mt-2">
                  ${item.attachment ? `
                  <button onclick="openAwardAttachment(${item.id})"
                     class="btn btn-sm btn-success me-2">
                     Βεβαίωση
                  </button>` : ""}

                  <button onclick="editAward(${item.id})"
                     class="btn btn-sm btn-outline-primary me-2">
                     ✏️ Επεξεργασία
                  </button>

                  <button onclick="deleteAward(${item.id})"
                     class="btn btn-sm btn-danger">
                     Διαγραφή
                  </button>
               </div>

            </div>
         </div>
      </div>`;
   }

   if (html === "") {
      html = `<div class="alert alert-secondary">Δεν υπάρχουν καταχωρήσεις.</div>`;
   }

   document.getElementById("awardsList").innerHTML = html;
}

// ─── DELETE AWARD ────────────────────────────────────────────────────────────
export async function deleteAward(id) {
   if (!confirm("Να διαγραφεί το βραβείο;")) return;
   await db.awards.delete(id);
   // Αν διαγράφεις την εγγραφή που επεξεργαζόσουν, βγάλε από edit mode
   if (editingAwardId === id) cancelEditAward();
   await loadAwards();
}

// ─── OPEN ATTACHMENT ─────────────────────────────────────────────────────────
export async function openAwardAttachment(id) {
   const item = await db.awards.get(id);
   if (!item || !item.attachment) { alert("Δεν υπάρχει αρχείο"); return; }
   window.open(URL.createObjectURL(item.attachment));
}

// ─── CLEAR FORM (βγάζει και από edit mode) ───────────────────────────────────
function clearAwardForm() {
   clearFields([
      "awardTitle", "awardCategory", "awardOrganizer", "awardDate",
      "awardPosition", "awardDescription", "awardAttachment"
   ]);
   editingAwardId = null;
   exitEditMode({ saveBtnId: "saveAwardBtn", cancelBtnId: "cancelEditAwardBtn" });
}

// ─── Expose στο window για onclick ───────────────────────────────────────────
window.deleteAward          = deleteAward;
window.openAwardAttachment  = openAwardAttachment;
window.editAward            = editAward;
window.cancelEditAward      = cancelEditAward;
