import {db} from "./db.js";

import {
 getCurrentUser
}
from "./auth.js";

import { fillFields, clearFields, enterEditMode, exitEditMode } from "./edithelper.js";

// null → νέα εγγραφή · id → επεξεργασία υπάρχουσας
let editingPublicationId = null;

// Αντιστοίχιση: πεδίο στη βάση → id στο HTML
const PUBLICATION_MAP = {
   publicationType: "publicationType",
   journal:         "titlePub",        // "Τίτλος Περιοδικού"
   paper:           "paper",           // "Τίτλος άρθρου"
   authors:         "authors",
   firstDate:       "firstDate",
   public_Date:     "public_Date",
   notesPubl:       "notes_publ",
};


// SAVE / UPDATE PUBLICATIONS

export async function savePublications(){

const user = getCurrentUser();
if(!user){

alert("Πρέπει να συνδεθείτε");

return;
}

const file =
document.getElementById("Public_attachment").files[0] || null;

const data = {

uid: user.uid,

publicationType:
document.getElementById("publicationType").value,

// Πριν δεν αποθηκευόταν καθόλου ο "Τίτλος Περιοδικού"
journal:
document.getElementById("titlePub").value,

paper:
document.getElementById("paper").value,

authors:
document.getElementById("authors").value,

firstDate:
document.getElementById("firstDate").value,

public_Date:
document.getElementById("public_Date").value,

notesPubl:
document.getElementById("notes_publ").value

};

if(editingPublicationId){

// ΕΝΗΜΕΡΩΣΗ — αν δεν επιλεγεί νέο αρχείο, μένει το παλιό
if(file) data.attachment = file;

await db.publications.update(editingPublicationId, data);

alert("Η δημοσίευση ενημερώθηκε");

}
else{

data.attachment = file;
data.createdAt = new Date().toISOString();

await db.publications.add(data);

alert("Η δημοσίευση αποθηκεύτηκε");

}

clearPublicationForm();

await loadPublications();

}

//LOAD PUBLICATIONS

export async function loadPublications(){

	const user = getCurrentUser();
	if(!user){
		document.getElementById("publicationsList")
		.innerHTML = "";

return;
	}
	const search =
	document.getElementById("searchInput")
	.value
	.toLowerCase();

	const publications =
	await db.publications
	.where("uid")
	.equals(user.uid)
	.toArray();

	let html = "";

	publications
	//.reverse()
	.forEach(item => {

	const combined = `
	${item.paper}
	${item.journal || ""}
	${item.authors}
	${item.publicationType}
	${item.notesPubl}
	`
	.toLowerCase();

	if(!combined.includes(search)) return;

	html += `

	<div class="card border mb-3 p-3">

	<div class="d-flex justify-content-between align-items-start flex-wrap gap-3">

	<div>

	<span class="badge bg-primary badge-type mb-2">
	${item.publicationType}
	</span>

	<h5 class="mb-1">
	${item.paper || "Χωρίς τίτλο"}
	</h5>

	${item.journal ? `
	<div class="mb-1">
	<b>Περιοδικό:</b> <em>${item.journal}</em>
	</div>
	` : ""}

	<div class="text-muted mb-2">
	${item.authors || ""}
	</div>

	<div>

    <b>Ημερομηνία αποστολής:</b>
    ${item.firstDate || "-"}

</div>

<div>

    <b>Ημερομηνία δημοσίευσης:</b>
	${item.public_Date || "-"}
</div>


<div>

<button
onclick="openPublic_Attachment(${item.id})"
class="btn btn-sm btn-success mb-2">
Άνοιγμα Αρχείου Δημοσίευσης
</button>

<br>

<button
onclick="editPublications(${item.id})"
class="btn btn-sm btn-outline-primary mb-2">
✏️ Επεξεργασία
</button>

<br>

<button
onclick="deletePublications(${item.id})"
class="btn btn-sm btn-danger">
Διαγραφή
</button>

</div>

</div>

${item.notesPubl ? `
<hr>
<p class="mb-0">
${item.notesPubl}
</p>
` : ""}

</div>

`;

});

if(html === ""){

html = `
<div class="alert alert-secondary">
Δεν υπάρχουν δημοσιεύσεις.
</div>
`;

}


document.getElementById("publicationsList")
.innerHTML = html;

}


// DELETE PUBLICATIONS

export async function deletePublications(id){
	const confirmDelete =
	confirm("Να διαγραφεί η δημοσίευση;");

	if(!confirmDelete) return;

	await db.publications.delete(id);

	// Αν διαγράφεις αυτό που επεξεργάζεσαι, βγες από edit mode
	if(editingPublicationId === id) cancelEditPublications();

	await loadPublications();

}

//OPEN PUBLIC_ATTACHMENT

export async function openPublic_Attachment(id){
	const item =
	await db.publications.get(id);

	if(!item || !item.attachment){

	alert("Δεν υπάρχει αρχείο");
	return;

	}

	const url = URL.createObjectURL(item.attachment);

	window.open(url);

}

// EDIT PUBLICATIONS

export async function editPublications(id){

	const item = await db.publications.get(id);
	if(!item) return;

	editingPublicationId = id;
	clearFields(["Public_attachment"]);
	fillFields(PUBLICATION_MAP, item);

	enterEditMode({
		saveBtnId:   "savePublications",
		cancelBtnId: "cancelEditPublicationsBtn",
		onCancel:    cancelEditPublications,
		updateLabel: "Ενημέρωση άρθρου",
		formId:      "formPublications",
		hints:       item.attachment ? ["Public_attachment"] : [],
	});

}

export function cancelEditPublications(){
	clearPublicationForm();
}

// Καθαρίζει ΜΟΝΟ τη φόρμα των δημοσιεύσεων
function clearPublicationForm(){

	clearFields([
		"publicationType", "titlePub", "paper", "authors",
		"firstDate", "public_Date", "notes_publ", "Public_attachment"
	]);

	editingPublicationId = null;

	exitEditMode({
		saveBtnId:   "savePublications",
		cancelBtnId: "cancelEditPublicationsBtn"
	});

}


window.openPublic_Attachment = openPublic_Attachment;
window.deletePublications = deletePublications;
window.editPublications = editPublications;
window.cancelEditPublications = cancelEditPublications;
