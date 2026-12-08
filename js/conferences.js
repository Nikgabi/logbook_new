import { db } from "./db.js";
import { getCurrentUser } from "./auth.js";
import { fillFields, clearFields, enterEditMode, exitEditMode } from "./edithelper.js";

let editingConferenceId = null;

// ─── Labels για εμφάνιση στη λίστα ──────────────────────────────────────────
const typeLabels = {
   watch:         "Παρακολούθηση",
   org_committee: "Οργανωτική Επιτροπή",
   sci_committee: "Επιστημονική Επιτροπή",
   chair:         "Προεδρείο",
   round_table:   "Στρογγυλή Τράπεζα",
   opening_speech:"Εναρκτήρια Ομιλία",
   lecture:       "Διάλεξη",
   announcement:  "Ελεύθερη Ανακοίνωση",
   poster:        "Poster",
   workshop:      "Workshop",
   trainer:       "Εκπαιδευτής"
};

const typeBadgeColor = {
   watch:         "bg-secondary",
   org_committee: "bg-warning text-dark",
   sci_committee: "bg-info text-dark",
   chair:         "bg-primary",
   round_table:   "bg-success",
   opening_speech:"bg-danger",
   lecture:       "bg-primary",
   announcement:  "bg-dark",
   poster:        "bg-secondary",
   workshop:      "bg-warning text-dark",
   trainer:       "bg-success"
};

// ─── Toggle sections στη φόρμα ───────────────────────────────────────────────
window.toggleConfSection = function(sectionId, checkbox) {
   document.getElementById(sectionId).style.display =
      checkbox.checked ? "block" : "none";
};

// ─── Προσθήκη / Αφαίρεση dynamic entries ────────────────────────────────────
const entryTemplates = {
   chair: () => `
      <div class="conf-entry input-group input-group-sm mb-2">
         <span class="input-group-text">Session</span>
         <input type="text" class="form-control" placeholder="Τίτλος session">
         <button type="button" class="btn btn-outline-danger" onclick="removeConfEntry(this)">✕</button>
      </div>`,
   round: () => `
      <div class="conf-entry mb-2">
         <input type="text" class="form-control form-control-sm mb-1" placeholder="Τίτλος στρογγυλής τράπεζας" data-field="title">
         <div class="input-group input-group-sm">
            <input type="text" class="form-control" placeholder="Συμμετέχοντες" data-field="participants">
            <button type="button" class="btn btn-outline-danger" onclick="removeConfEntry(this)">✕</button>
         </div>
      </div>`,
   opening: () => `
      <div class="conf-entry input-group input-group-sm mb-2">
         <input type="text" class="form-control" placeholder="Τίτλος ομιλίας">
         <button type="button" class="btn btn-outline-danger" onclick="removeConfEntry(this)">✕</button>
      </div>`,
   lecture: () => `
      <div class="conf-entry input-group input-group-sm mb-2">
         <input type="text" class="form-control" placeholder="Τίτλος διάλεξης">
         <button type="button" class="btn btn-outline-danger" onclick="removeConfEntry(this)">✕</button>
      </div>`,
   announce: () => `
      <div class="conf-entry mb-2">
         <input type="text" class="form-control form-control-sm mb-1" placeholder="Τίτλος ανακοίνωσης" data-field="title">
         <div class="input-group input-group-sm">
            <input type="text" class="form-control" placeholder="Ονόματα συγγραφέων" data-field="authors">
            <button type="button" class="btn btn-outline-danger" onclick="removeConfEntry(this)">✕</button>
         </div>
      </div>`,
   poster: () => `
      <div class="conf-entry mb-2">
         <input type="text" class="form-control form-control-sm mb-1" placeholder="Τίτλος poster" data-field="title">
         <div class="input-group input-group-sm">
            <input type="text" class="form-control" placeholder="Ονόματα συγγραφέων" data-field="authors">
            <button type="button" class="btn btn-outline-danger" onclick="removeConfEntry(this)">✕</button>
         </div>
      </div>`
};

window.addConfEntry = function(containerId, type) {
   const container = document.getElementById(containerId);
   const div = document.createElement("div");
   div.innerHTML = entryTemplates[type]();
   container.appendChild(div.firstElementChild);
};

window.removeConfEntry = function(btn) {
   btn.closest(".conf-entry").remove();
};

// ─── Βοηθητική: διαβάζει entries ενός container ─────────────────────────────
function readConfEntries(containerId, fields) {
   const container = document.getElementById(containerId);
   if (!container) return [];
   const results = [];
   container.querySelectorAll(".conf-entry").forEach(entry => {
      const obj = {};
      if (fields.length === 1) {
         // input group — παίρνει το πρώτο text input
         const inp = entry.querySelector("input[type=text]");
         obj[fields[0]] = inp ? inp.value.trim() : "";
      } else {
         // πολλαπλά πεδία με data-field
         fields.forEach(f => {
            const inp = entry.querySelector(`[data-field="${f}"]`);
            obj[f] = inp ? inp.value.trim() : "";
         });
      }
      if (Object.values(obj).some(v => v !== "")) results.push(obj);
   });
   return results;
}

// ─── ΣΥΛΛΟΓΗ ΣΥΜΜΕΤΟΧΩΝ ΑΠΟ ΤΗ ΦΟΡΜΑ ───────────────────────────────────────────
function collectParticipations() {
   const participations = [];
   const checked = id => document.getElementById(id).checked;

   if (checked("chkWatch"))
      participations.push({ type: "watch" });

   if (checked("chkOrg"))
      participations.push({ type: "org_committee", role: document.getElementById("orgRole").value });

   if (checked("chkSci"))
      participations.push({ type: "sci_committee", role: document.getElementById("sciRole").value });

   if (checked("chkChair"))
      readConfEntries("entriesChair", ["title"])
         .forEach(e => participations.push({ type: "chair", title: e.title }));

   if (checked("chkRound"))
      readConfEntries("entriesRound", ["title", "participants"])
         .forEach(e => participations.push({ type: "round_table", title: e.title, participants: e.participants }));

   if (checked("chkOpening"))
      readConfEntries("entriesOpening", ["title"])
         .forEach(e => participations.push({ type: "opening_speech", title: e.title }));

   if (checked("chkLecture"))
      readConfEntries("entriesLecture", ["title"])
         .forEach(e => participations.push({ type: "lecture", title: e.title }));

   if (checked("chkAnnounce"))
      readConfEntries("entriesAnnounce", ["title", "authors"])
         .forEach(e => participations.push({ type: "announcement", title: e.title, authors: e.authors }));

   if (checked("chkPoster"))
      readConfEntries("entriesPoster", ["title", "authors"])
         .forEach(e => participations.push({ type: "poster", title: e.title, authors: e.authors }));

   if (checked("chkWorkshop"))
      participations.push({ type: "workshop", title: document.getElementById("workshopTitle").value.trim() });

   if (checked("chkTrainer"))
      participations.push({ type: "trainer", topic: document.getElementById("trainerTopic").value.trim() });

   return participations;
}

// ─── SAVE / UPDATE CONFERENCE ────────────────────────────────────────────────
export async function saveConference() {

   const user = getCurrentUser();
   if (!user) {
      alert("Πρέπει να συνδεθείτε");
      return;
   }

   const title = document.getElementById("confTitle").value.trim();
   if (!title) {
      alert("Παρακαλώ συμπληρώστε τον τίτλο του συνεδρίου.");
      return;
   }

   const file    = document.getElementById("confAttachment").files[0] || null;
   const remarks = document.getElementById("confRemarks").value.trim();

   const data = {
      uid:       user.uid,
      title,
      society:   document.getElementById("confSociety").value.trim(),
      city:      document.getElementById("confCity").value.trim(),
      country:   document.getElementById("confCountry").value,
      startDate: document.getElementById("confDateFrom").value,
      endDate:   document.getElementById("confDateTo").value,
      remarks
   };

   const participations = collectParticipations();
   const wasEditing = !!editingConferenceId;

   // Όλα μαζί σε μία transaction: ή γράφονται όλα ή τίποτα
   await db.transaction("rw", db.conferences, db.conference_participations, async () => {

      let conferenceId;

      if (editingConferenceId) {
         // ── ΕΝΗΜΕΡΩΣΗ ──
         if (file) data.attachment = file;     // αλλιώς μένει το παλιό αρχείο
         await db.conferences.update(editingConferenceId, data);
         conferenceId = editingConferenceId;

         // οι συμμετοχές ξαναγράφονται από τη φόρμα
         await db.conference_participations
            .where("conferenceId").equals(conferenceId)
            .delete();
      } else {
         // ── ΝΕΑ ΕΓΓΡΑΦΗ ──
         data.attachment = file;
         data.createdAt  = new Date().toISOString();
         conferenceId = await db.conferences.add(data);
      }

      if (participations.length > 0) {
         await db.conference_participations.bulkAdd(
            participations.map(p => ({
               ...p,
               conferenceId,
               uid: user.uid,
               notes: remarks
            }))
         );
      }
   });

   alert(wasEditing ? "Το συνέδριο ενημερώθηκε!" : "Το συνέδριο αποθηκεύτηκε!");
   clearConferenceForm();
   await loadConferences();
}

// ─── EDIT CONFERENCE ─────────────────────────────────────────────────────────
const CONF_MAP = {
   title:     "confTitle",
   society:   "confSociety",
   city:      "confCity",
   country:   "confCountry",
   startDate: "confDateFrom",
   endDate:   "confDateTo",
};

// Πώς αντιστοιχεί κάθε τύπος συμμετοχής με τα στοιχεία της φόρμας
const ENTRY_TYPES = {
   chair:          { chk: "chkChair",    sec: "secChair",    box: "entriesChair",    tpl: "chair",    fields: ["title"] },
   round_table:    { chk: "chkRound",    sec: "secRound",    box: "entriesRound",    tpl: "round",    fields: ["title", "participants"] },
   opening_speech: { chk: "chkOpening",  sec: "secOpening",  box: "entriesOpening",  tpl: "opening",  fields: ["title"] },
   lecture:        { chk: "chkLecture",  sec: "secLecture",  box: "entriesLecture",  tpl: "lecture",  fields: ["title"] },
   announcement:   { chk: "chkAnnounce", sec: "secAnnounce", box: "entriesAnnounce", tpl: "announce", fields: ["title", "authors"] },
   poster:         { chk: "chkPoster",   sec: "secPoster",   box: "entriesPoster",   tpl: "poster",   fields: ["title", "authors"] },
};

function makeEntryRow(tpl) {
   const wrap = document.createElement("div");
   wrap.innerHTML = entryTemplates[tpl]().trim();
   return wrap.firstElementChild;
}

function openConfSection(chkId, secId) {
   document.getElementById(chkId).checked = true;
   if (secId) document.getElementById(secId).style.display = "block";
}

export async function editConference(id) {
   const conf = await db.conferences.get(id);
   if (!conf) return;

   const parts = await db.conference_participations
      .where("conferenceId").equals(id)
      .toArray();

   resetConferenceFields();          // καθαρή φόρμα, μετά γέμισμα
   editingConferenceId = id;

   fillFields(CONF_MAP, conf);

   // Παρατηρήσεις: οι νέες εγγραφές τις έχουν στο conf.remarks,
   // οι παλιές μόνο μέσα στις συμμετοχές (πεδίο notes)
   document.getElementById("confRemarks").value =
      conf.remarks ?? parts.find(p => p.notes)?.notes ?? "";

   const ofType = t => parts.filter(p => p.type === t);

   if (ofType("watch").length)
      document.getElementById("chkWatch").checked = true;

   const org = ofType("org_committee")[0];
   if (org) { openConfSection("chkOrg", "secOrg"); document.getElementById("orgRole").value = org.role || ""; }

   const sci = ofType("sci_committee")[0];
   if (sci) { openConfSection("chkSci", "secSci"); document.getElementById("sciRole").value = sci.role || ""; }

   // Πολλαπλές συμμετοχές: μία γραμμή ανά εγγραφή
   for (const [type, cfg] of Object.entries(ENTRY_TYPES)) {
      const list = ofType(type);
      if (!list.length) continue;

      openConfSection(cfg.chk, cfg.sec);
      const box = document.getElementById(cfg.box);
      box.innerHTML = "";

      list.forEach(part => {
         const row = makeEntryRow(cfg.tpl);
         if (cfg.fields.length === 1) {
            row.querySelector("input[type=text]").value = part[cfg.fields[0]] ?? "";
         } else {
            cfg.fields.forEach(f => {
               row.querySelector(`[data-field="${f}"]`).value = part[f] ?? "";
            });
         }
         box.appendChild(row);
      });
   }

   const ws = ofType("workshop")[0];
   if (ws) { openConfSection("chkWorkshop", "secWorkshop"); document.getElementById("workshopTitle").value = ws.title || ""; }

   const tr = ofType("trainer")[0];
   if (tr) { openConfSection("chkTrainer", "secTrainer"); document.getElementById("trainerTopic").value = tr.topic || ""; }

   enterEditMode({
      saveBtnId:   "saveConferenceBtn",
      cancelBtnId: "cancelEditConferenceBtn",
      onCancel:    cancelEditConference,
      updateLabel: "Ενημέρωση Συνεδρίου",
      formId:      "conferenceForm",
      hints:       conf.attachment ? ["confAttachment"] : [],
   });
}

export function cancelEditConference() {
   clearConferenceForm();
}

// ─── LOAD CONFERENCES ────────────────────────────────────────────────────────
export async function loadConferences() {

   const user = getCurrentUser();
   if (!user) {
      document.getElementById("conferencesList").innerHTML = "";
      return;
   }

   const search = document.getElementById("confSearchInput").value.toLowerCase();

   const conferences = await db.conferences
      .where("uid").equals(user.uid)
      .reverse()
      .sortBy("createdAt");

   let html = "";

   for (const conf of conferences) {

      const combined = `${conf.title} ${conf.society} ${conf.city} ${conf.country}`.toLowerCase();
      if (!combined.includes(search)) continue;

      // Φόρτωση συμμετοχών
      const parts = await db.conference_participations
         .where("conferenceId").equals(conf.id)
         .toArray();

      const badgesHtml = parts.map(p =>
         `<span class="badge ${typeBadgeColor[p.type] || 'bg-secondary'} badge-type me-1 mb-1">
            ${typeLabels[p.type] || p.type}
            ${p.title ? `— ${p.title}` : ""}
            ${p.role  ? `(${p.role})` : ""}
         </span>`
      ).join("");

      html += `
      <div class="card border mb-3 p-3">
         <div class="d-flex justify-content-between align-items-start flex-wrap gap-3">
            <div class="flex-grow-1">

               <h5 class="mb-1">${conf.title || "Χωρίς τίτλο"}</h5>

               <div class="text-muted mb-1">${conf.society || ""}</div>

               <div class="mb-1">
                  <b>Τόπος:</b> ${conf.city || "-"}, ${conf.country || ""}
               </div>

               <div class="mb-2">
                  <b>Ημερομηνίες:</b>
                  ${conf.startDate || "-"} – ${conf.endDate || "-"}
               </div>

               <div class="mb-2">${badgesHtml}</div>

               ${conf.attachment ? `
               <button onclick="openConfAttachment(${conf.id})"
                  class="btn btn-sm btn-success me-2">
                  Πιστοποιητικό
               </button>` : ""}

               <button onclick="editConference(${conf.id})"
                  class="btn btn-sm btn-outline-primary me-2">
                  ✏️ Επεξεργασία
               </button>

               <button onclick="deleteConference(${conf.id})"
                  class="btn btn-sm btn-danger">
                  Διαγραφή
               </button>

            </div>
         </div>
      </div>`;
   }

   if (html === "") {
      html = `<div class="alert alert-secondary">Δεν υπάρχουν καταχωρήσεις.</div>`;
   }

   document.getElementById("conferencesList").innerHTML = html;
}

// ─── DELETE CONFERENCE ───────────────────────────────────────────────────────
export async function deleteConference(id) {
   if (!confirm("Να διαγραφεί το συνέδριο;")) return;

   await db.conferences.delete(id);
   if (editingConferenceId === id) cancelEditConference();
   // Διαγραφή και των συμμετοχών
   await db.conference_participations
      .where("conferenceId").equals(id)
      .delete();

   await loadConferences();
}

// ─── OPEN ATTACHMENT ─────────────────────────────────────────────────────────
export async function openConfAttachment(id) {
   const item = await db.conferences.get(id);
   if (!item || !item.attachment) {
      alert("Δεν υπάρχει αρχείο");
      return;
   }
   window.open(URL.createObjectURL(item.attachment));
}

// ─── CLEAR FORM ──────────────────────────────────────────────────────────────
// Επαναφέρει ΟΛΑ τα πεδία (και τις δυναμικές γραμμές) στην αρχική κατάσταση
function resetConferenceFields() {
   clearFields([
      "confTitle", "confSociety", "confCity", "confCountry",
      "confDateFrom", "confDateTo", "confAttachment", "confRemarks",
      "workshopTitle", "trainerTopic", "orgRole", "sciRole",
      "chkWatch", "chkOrg", "chkSci", "chkChair", "chkRound", "chkOpening",
      "chkLecture", "chkAnnounce", "chkPoster", "chkWorkshop", "chkTrainer"
   ]);

   ["secOrg","secSci","secChair","secRound","secOpening",
    "secLecture","secAnnounce","secPoster","secWorkshop","secTrainer"]
      .forEach(id => {
         const el = document.getElementById(id);
         if (el) el.style.display = "none";
      });

   // Κάθε λίστα ξαναγίνεται μία κενή γραμμή
   for (const cfg of Object.values(ENTRY_TYPES)) {
      const box = document.getElementById(cfg.box);
      if (!box) continue;
      box.innerHTML = "";
      box.appendChild(makeEntryRow(cfg.tpl));
   }
}

function clearConferenceForm() {
   resetConferenceFields();
   editingConferenceId = null;
   exitEditMode({ saveBtnId: "saveConferenceBtn", cancelBtnId: "cancelEditConferenceBtn" });
}

// ─── Expose στο window για onclick ──────────────────────────────────────────
window.deleteConference    = deleteConference;
window.openConfAttachment  = openConfAttachment;

window.editConference       = editConference;
window.cancelEditConference = cancelEditConference;
