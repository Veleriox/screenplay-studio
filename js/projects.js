import "./theme.js";
import { requireAuth } from "./auth-guard.js";
import { logout } from "./auth.js";
import { createProject, listProjects, updateProject, deleteProject } from "./database.js";
import { formatDate, formatError } from "./utils.js";

const user = await requireAuth();
const list = document.querySelector("#projects-list");
const search = document.querySelector("#project-search");
const sort = document.querySelector("#project-sort");
const errorElement = document.querySelector("#projects-error");
const dialog = document.querySelector("#project-dialog");
const form = document.querySelector("#project-form");
const dialogError = document.querySelector("#project-dialog-error");
const deleteDialog = document.querySelector("#delete-project-dialog");
const deleteForm = document.querySelector("#delete-project-form");
const deleteConfirmation = document.querySelector("#delete-project-confirmation");
const deleteButton = document.querySelector("#delete-project-submit");
const deleteError = document.querySelector("#delete-project-error");

let projects = [];
let editingProjectId = null;
let projectToDelete = null;

function render() {
  const term = search.value.trim().toLowerCase();
  const filtered = projects
    .filter((project) => project.title.toLowerCase().includes(term))
    .sort((a, b) => {
      if (sort.value === "title") return a.title.localeCompare(b.title);
      const aTime = a.updatedAt?.toMillis?.() || 0;
      const bTime = b.updatedAt?.toMillis?.() || 0;
      return bTime - aTime;
    });

  list.innerHTML = "";
  if (!filtered.length) {
    list.innerHTML = `<p class="project-meta">${term ? "No matching screenplays." : "No screenplays yet."}</p>`;
    return;
  }

  filtered.forEach((project) => {
    const card = document.createElement("article");
    card.className = "project-card";
    card.innerHTML = `
      <h2></h2>
      <div class="project-meta"></div>
      <div class="project-card-actions">
        <button type="button" data-action="open">Open</button>
        <button type="button" data-action="rename">Edit details</button>
        <button type="button" data-action="delete">Delete</button>
      </div>`;
    card.querySelector("h2").textContent = project.title;
    card.querySelector(".project-meta").textContent =
      `${project.format}\nModified ${formatDate(project.updatedAt)}\n${project.author}`;
    card.querySelector('[data-action="open"]').addEventListener("click", () => openProject(project.projectId));
    card.querySelector('[data-action="rename"]').addEventListener("click", () => openProjectDialog(project));
    card.querySelector('[data-action="delete"]').addEventListener("click", () => removeProject(project));
    list.append(card);
  });
}

async function loadProjects() {
  errorElement.textContent = "";
  try {
    projects = await listProjects(user.uid);
    render();
  } catch (error) {
    errorElement.textContent = formatError(error);
  }
}

function openProjectDialog(project = null) {
  editingProjectId = project?.projectId || null;
  dialog.querySelector("#project-dialog-title").textContent = project ? "Edit screenplay" : "New screenplay";
  document.querySelector("#project-dialog-submit").textContent = project ? "Save" : "Create";
  form.elements.title.value = project?.title || "";
  form.elements.author.value = project?.author || user.displayName || "";
  form.elements.format.value = project?.format || "Feature film";
  form.elements.logline.value = project?.logline || "";
  dialogError.textContent = "";
  dialog.showModal();
  form.elements.title.focus();
}

function openProject(projectId) {
  window.location.href = `./editor.html?project=${encodeURIComponent(projectId)}`;
}

async function removeProject(project) {
  projectToDelete = project;
  document.querySelector("#delete-project-title").textContent = project.title;
  deleteConfirmation.value = "";
  deleteError.textContent = "";
  deleteButton.disabled = true;
  deleteDialog.showModal();
  deleteConfirmation.focus();
}

async function confirmProjectDeletion(event) {
  event.preventDefault();
  if (!projectToDelete || deleteConfirmation.value !== projectToDelete.title) return;
  deleteButton.disabled = true;
  deleteButton.textContent = "Deleting...";
  deleteError.textContent = "";
  try {
    await deleteProject(user.uid, projectToDelete.projectId);
    projects = projects.filter((item) => item.projectId !== projectToDelete.projectId);
    deleteDialog.close();
    projectToDelete = null;
    render();
  } catch (error) {
    deleteError.textContent = formatError(error);
    deleteButton.disabled = deleteConfirmation.value !== projectToDelete.title;
  } finally {
    deleteButton.textContent = "Delete screenplay";
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const details = {
    title: form.elements.title.value.trim(),
    author: form.elements.author.value.trim(),
    format: form.elements.format.value,
    logline: form.elements.logline.value.trim()
  };
  if (!details.title || !details.author) {
    dialogError.textContent = "Title and author are required.";
    return;
  }

  const submit = document.querySelector("#project-dialog-submit");
  submit.disabled = true;
  try {
    if (editingProjectId) {
      await updateProject(user.uid, editingProjectId, details);
      const index = projects.findIndex((project) => project.projectId === editingProjectId);
      projects[index] = { ...projects[index], ...details };
      render();
    } else {
      const project = await createProject(user.uid, details);
      openProject(project.projectId);
      return;
    }
    dialog.close();
  } catch (error) {
    dialogError.textContent = formatError(error);
  } finally {
    submit.disabled = false;
  }
});

document.querySelector("#new-project-button").addEventListener("click", () => openProjectDialog());
document.querySelector("#project-dialog-cancel").addEventListener("click", () => dialog.close());
deleteConfirmation.addEventListener("input", () => {
  deleteButton.disabled = !projectToDelete || deleteConfirmation.value !== projectToDelete.title;
  deleteError.textContent = "";
});
deleteForm.addEventListener("submit", confirmProjectDeletion);
document.querySelector("#delete-project-cancel").addEventListener("click", () => {
  deleteDialog.close();
  projectToDelete = null;
});
document.querySelector("#logout-button").addEventListener("click", async () => {
  await logout();
  window.location.href = "./login.html";
});
search.addEventListener("input", render);
sort.addEventListener("change", render);

await loadProjects();
