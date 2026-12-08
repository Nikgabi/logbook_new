// ═════════════════════════════════════════════════════════════════════════════
// edithelper.js — ΚΟΙΝΕΣ ΒΟΗΘΗΤΙΚΕΣ ΓΙΑ ΛΕΙΤΟΥΡΓΙΑ ΕΠΕΞΕΡΓΑΣΙΑΣ (EDIT MODE)
//
// Το χρησιμοποιούν ΟΛΑ τα modules (awards.js, jobs.js, research.js ...).
// Έτσι οι υπογραφές των συναρτήσεων είναι πάντα ίδιες παντού και δεν
// υπάρχει περίπτωση να "σπάσει" κάποιο αρχείο επειδή καλεί λάθος συνάρτηση.
// ═════════════════════════════════════════════════════════════════════════════

const HINT_CLASS = "edit-file-hint";

// ─── Γεμίζει φόρμα από ένα αντικείμενο της βάσης ────────────────────────────
// map = { πεδίοΣτηΒάση: "idΣτοHTML", ... }
// Υποστηρίζει text / number / date / select / textarea / checkbox.
// Τα <input type="file"> αγνοούνται (ο browser δεν επιτρέπει προσυμπλήρωση).
export function fillFields(map, item) {
   for (const [key, id] of Object.entries(map)) {
      const el = document.getElementById(id);
      if (!el || el.type === "file") continue;

      const value = item[key];

      if (el.type === "checkbox") {
         el.checked = !!value;
      } else if (el.type === "number" && (value === 0 || value == null)) {
         el.value = "";
      } else {
         el.value = value ?? "";
      }
   }
}

// ─── Καθαρίζει μια λίστα πεδίων (και ξαναενεργοποιεί όσα ήταν disabled) ─────
export function clearFields(ids) {
   ids.forEach(id => {
      const el = document.getElementById(id);
      if (!el) return;

      if (el.type === "checkbox") el.checked = false;
      else if (el.tagName === "SELECT") el.selectedIndex = 0;
      else el.value = "";            // καθαρίζει και τα file inputs

      el.disabled = false;
   });
}

// ─── Μπαίνει σε λειτουργία επεξεργασίας ─────────────────────────────────────
// Αλλάζει το κουμπί αποθήκευσης σε "Ενημέρωση" (κίτρινο), δείχνει κουμπί
// "Άκυρο Επεξεργασίας" και μετακινεί την οθόνη στη φόρμα.
//
//   saveBtnId    : id του κουμπιού αποθήκευσης
//   cancelBtnId  : id που θα πάρει το κουμπί ακύρωσης (δημιουργείται αυτόματα)
//   onCancel     : συνάρτηση που τρέχει όταν πατηθεί το "Άκυρο"
//   updateLabel  : κείμενο του κουμπιού κατά την επεξεργασία
//   formId       : id της κάρτας-φόρμας (για scroll)
//   hints        : λίστα από id file-inputs όπου υπάρχει ήδη αρχείο
//   hintText     : (προαιρετικό) δικό σας κείμενο υπόδειξης
export function enterEditMode({
   saveBtnId, cancelBtnId, onCancel, updateLabel, formId,
   hints = [], hintText
}) {
   const btn = document.getElementById(saveBtnId);

   if (btn) {
      // Θυμόμαστε το αρχικό κείμενο και τις αρχικές κλάσεις (π.χ. btn-success)
      if (btn.dataset.saveLabel === undefined) {
         btn.dataset.saveLabel = btn.textContent.trim();
         btn.dataset.saveClass = btn.className;
      }

      btn.textContent = updateLabel;
      btn.classList.remove("btn-primary", "btn-success");
      btn.classList.add("btn-warning");

      let cancel = document.getElementById(cancelBtnId);
      if (!cancel) {
         cancel = document.createElement("button");
         cancel.id = cancelBtnId;
         cancel.type = "button";
         cancel.className = "btn btn-outline-secondary mt-2 w-100";
         cancel.textContent = "Άκυρο Επεξεργασίας";
         btn.insertAdjacentElement("afterend", cancel);
      }
      cancel.onclick = onCancel;
      cancel.style.display = "block";
   }

   // Υπόδειξη κάτω από τα file inputs όταν υπάρχει ήδη αρχείο
   document
      .querySelectorAll(`.${HINT_CLASS}[data-owner="${saveBtnId}"]`)
      .forEach(h => h.remove());

   hints.forEach(inputId => {
      const input = document.getElementById(inputId);
      if (!input) return;
      const hint = document.createElement("div");
      hint.className = `form-text text-success ${HINT_CLASS}`;
      hint.dataset.owner = saveBtnId;
      hint.textContent = hintText ||
         "✔ Υπάρχει ήδη αρχείο. Επιλέξτε νέο μόνο αν θέλετε να το αντικαταστήσετε.";
      input.insertAdjacentElement("afterend", hint);
   });

   document.getElementById(formId)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
}

// ─── Βγαίνει από λειτουργία επεξεργασίας ────────────────────────────────────
export function exitEditMode({ saveBtnId, cancelBtnId }) {
   const btn = document.getElementById(saveBtnId);

   if (btn && btn.dataset.saveLabel !== undefined) {
      btn.textContent = btn.dataset.saveLabel;
      btn.className   = btn.dataset.saveClass;
   }

   const cancel = document.getElementById(cancelBtnId);
   if (cancel) cancel.style.display = "none";

   document
      .querySelectorAll(`.${HINT_CLASS}[data-owner="${saveBtnId}"]`)
      .forEach(h => h.remove());
}
