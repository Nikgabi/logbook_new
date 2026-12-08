import { db } from "./db.js";
import { getCurrentUser } from "./auth.js";
import { fillFields, clearFields, enterEditMode, exitEditMode } from "./edithelper.js";

// null → νέα εγγραφή · id → επεξεργασία υπάρχουσας
let editingJobId = null;

// Αντιστοίχιση: πεδίο στη βάση → id στο HTML
const JOB_MAP = {
   startDate:         "jobStartDate",
   endDate:           "jobEndDate",
   currentEmployment: "currentJob",
   organizationType:  "organizationType",
   organizationName:  "organizationName",
   department:        "department",
   grade:             "jobGrade",
};

// ─── SAVE / UPDATE ───────────────────────────────────────────────────────────
export async function saveJob() {
   const user = getCurrentUser();
   if (!user) { alert("Πρέπει να συνδεθείτε"); return; }

   const file = document.getElementById("jobAttachment").files[0] || null;
   const data = {
      uid: user.uid,
      startDate:          document.getElementById("jobStartDate").value,
      endDate:            document.getElementById("jobEndDate").value,
      currentEmployment:  document.getElementById("currentJob").checked,
      organizationType:   document.getElementById("organizationType").value,
      organizationName:   document.getElementById("organizationName").value,
      department:         document.getElementById("department").value,
      grade:              document.getElementById("jobGrade").value,
   };

   if (editingJobId) {
      if (file) data.attachment = file;     // αλλιώς μένει το παλιό αρχείο
      await db.jobs.update(editingJobId, data);
      alert("Η προϋπηρεσία ενημερώθηκε!");
   } else {
      data.attachment = file;
      data.createdAt = new Date().toISOString();
      await db.jobs.add(data);
      alert("Η προϋπηρεσία αποθηκεύτηκε");
   }

   clearJobForm();
   await loadJobs();
}

// ─── LOAD ────────────────────────────────────────────────────────────────────
export async function loadJobs(){

   const user = getCurrentUser();

   if(!user){
      document.getElementById("jobsList").innerHTML = "";
      return;
   }

   const jobs =
      await db.jobs
      .where("uid")
      .equals(user.uid)
      .reverse()
      .sortBy("createdAt");

   let html = "";

   for(const item of jobs){

      html += `

      <div class="card mb-3">

         <div class="card-body">

            <h5>

               ${item.organizationName}

            </h5>

            <p>

               ${item.grade}
               <br>

               ${item.department}
               <br>

               ${item.startDate}
               -
               ${item.currentEmployment
                  ? "Σήμερα"
                  : item.endDate}

            </p>

            ${
               item.attachment
               ?

               `<button
                  onclick="openJobAttachment(${item.id})"
                  class="btn btn-sm btn-success me-2">

                  Βεβαίωση

               </button>`

               : ""
            }

            <button
               onclick="editJob(${item.id})"
               class="btn btn-sm btn-outline-primary me-2">

               ✏️ Επεξεργασία

            </button>

            <button
               onclick="deleteJob(${item.id})"
               class="btn btn-sm btn-danger">

               Διαγραφή

            </button>

         </div>

      </div>

      `;

   }

   document.getElementById("jobsList").innerHTML = html;

}

// ─── DELETE ──────────────────────────────────────────────────────────────────
export async function deleteJob(id){

   const confirmDelete =
      confirm(
         "Να διαγραφεί η προϋπηρεσία;"
      );

   if(!confirmDelete)
      return;

   await db.jobs.delete(id);

   // Αν διαγράφεις αυτό που επεξεργάζεσαι, βγες από edit mode
   if (editingJobId === id) cancelEditJob();

   await loadJobs();

}

// ─── OPEN ATTACHMENT ─────────────────────────────────────────────────────────
export async function openJobAttachment(id){

   const item =
      await db.jobs.get(id);

   if(
      !item ||
      !item.attachment
   ) return;

   const url =
      URL.createObjectURL(
         item.attachment
      );

   window.open(
      url,
      "_blank"
   );

}

// ─── EDIT ────────────────────────────────────────────────────────────────────
export async function editJob(id) {
   const item = await db.jobs.get(id);
   if (!item) return;

   editingJobId = id;
   clearFields(["jobAttachment"]);
   fillFields(JOB_MAP, item);

   // Το "Έως" κλειδώνει όταν είναι τρέχουσα εργασία
   document.getElementById("jobEndDate").disabled = !!item.currentEmployment;

   enterEditMode({
      saveBtnId:   "saveJobBtn",
      cancelBtnId: "cancelEditJobBtn",
      onCancel:    cancelEditJob,
      updateLabel: "Ενημέρωση Προϋπηρεσίας",
      formId:      "jobForm",
      hints:       item.attachment ? ["jobAttachment"] : [],
   });
}

export function cancelEditJob() {
   clearJobForm();
}

// ─── CLEAR ───────────────────────────────────────────────────────────────────
function clearJobForm() {
   clearFields([
      "jobStartDate", "jobEndDate", "currentJob", "organizationType",
      "organizationName", "department", "jobGrade", "jobAttachment"
   ]);
   editingJobId = null;
   exitEditMode({ saveBtnId: "saveJobBtn", cancelBtnId: "cancelEditJobBtn" });
}

window.editJob = editJob;
window.cancelEditJob = cancelEditJob;
window.deleteJob = deleteJob;
window.openJobAttachment = openJobAttachment;
