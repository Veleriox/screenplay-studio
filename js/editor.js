import "./theme.js";
import { requireAuth } from "./auth-guard.js";
import { toggleTheme } from "./theme.js";
import {
  getProject,
  updateProject,
  listScenes,
  saveScene,
  deleteScene,
  listElements,
  saveAllElements
} from "./database.js";
import { ELEMENT_LABELS } from "./elements.js?v=editor-fix-3";
import { normalizeElementType, renderNextElementPicker, makeBlockElement } from "./screenplay-engine.js?v=editor-fix-3";
import { paginateElements } from "./pagination.js";
import { collectCharacters, renameCharacter } from "./characters.js";
import { serializeFountain, serializePlainText, parseFountain } from "./fountain.js";
import { downloadText, safeFilename, printScreenplay } from "./export.js";
import { UndoRedo } from "./undo-redo.js";
import { Autosave } from "./autosave.js";
import { formatError } from "./utils.js";
import { findMatches, replaceAll } from "./search.js";

const user = await requireAuth();
const params = new URLSearchParams(window.location.search);
const projectId = params.get("project");
if (!projectId) window.location.replace("./projects.html");

const titleElement = document.querySelector("#project-title");
const saveStatus = document.querySelector("#save-status");
const sceneList = document.querySelector("#scene-list");
const pages = document.querySelector("#pages");
const editorError = document.querySelector("#editor-error");
const elementPicker = document.querySelector("#element-picker");
const sceneDialog = document.querySelector("#scene-dialog");
const settingsDialog = document.querySelector("#settings-dialog");

let project = null;
let scenes = [];
let activeSceneId = null;
let pickerAnchorId = null;
let isDirty = false;
let history = new UndoRedo();

const setSaveStatus = (text, state) => {
  saveStatus.textContent = text;
  saveStatus.dataset.state = state;
};

async function persistProjectMetadata() {
  await updateProject(user.uid, projectId, {
    title: project.title,
    author: project.author,
    format: project.format,
    logline: project.logline || "",
    pageSize: project.pageSize,
    titlePage: project.titlePage || {}
  });
}

async function persistActiveScene() {
  const scene = scenes.find((item) => item.sceneId === activeSceneId);
  if (!scene) return;
  scene.updatedAt = new Date();
  await saveScene(user.uid, projectId, scene);
  await saveAllElements(user.uid, projectId, scene.sceneId, scene.elements);
  isDirty = false;
}

async function persistAllScenes() {
  for (const scene of scenes) {
    await saveScene(user.uid, projectId, scene);
    await saveAllElements(user.uid, projectId, scene.sceneId, scene.elements);
  }
  isDirty = false;
  setSaveStatus("Saved", "saved");
}

const autosave = new Autosave(persistActiveScene, setSaveStatus);

function markDirty() {
  isDirty = true;
  autosave.schedule();
}

function snapshot() {
  return scenes.map((scene) => ({
    ...scene,
    elements: scene.elements.map((element) => ({ ...element }))
  }));
}

function restore(snapshotState) {
  scenes = snapshotState;
  if (!scenes.find((scene) => scene.sceneId === activeSceneId) && scenes[0]) {
    activeSceneId = scenes[0].sceneId;
  }
  renderSceneList();
  renderPages();
  markDirty();
}

async function load() {
  setSaveStatus("Loading...", "saving");
  project = await getProject(user.uid, projectId);
  if (!project) {
    window.location.replace("./projects.html");
    return;
  }
  titleElement.textContent = project.title;
  document.title = `${project.title} - Veleriox`;
  scenes = await listScenes(user.uid, projectId);

  if (!scenes.length) {
    const scene = createSceneData("INT.", "SCENE LOCATION", "DAY", 1);
    await saveScene(user.uid, projectId, scene);
    await saveAllElements(user.uid, projectId, scene.sceneId, scene.elements);
    scenes = [scene];
  }

  for (const scene of scenes) {
    const storedElements = await listElements(user.uid, projectId, scene.sceneId);
    if (storedElements.length) {
      scene.elements = storedElements;
    } else if (scene.elements?.length) {
      scene.elements = scene.elements.map((element, index) => ({
        ...element,
        elementId: element.elementId || crypto.randomUUID(),
        order: index
      }));
      await saveAllElements(user.uid, projectId, scene.sceneId, scene.elements);
      await saveScene(user.uid, projectId, scene);
    } else {
      const heading = makeBlockElement("scene", scene.headingText || "INT. SCENE - DAY", 0);
      scene.elements = [heading];
      await saveAllElements(user.uid, projectId, scene.sceneId, scene.elements);
    }
  }
  activeSceneId = scenes[0].sceneId;
  renderSceneList();
  renderPages();
  await updateProject(user.uid, projectId, { lastOpenedAt: new Date() });
  editorError.hidden = true;
  setSaveStatus("Saved", "saved");
}

function createSceneData(headingType, location, timeOfDay, order) {
  const sceneId = crypto.randomUUID();
  const headingText = `${headingType} ${location.trim().toUpperCase()} - ${timeOfDay.trim().toUpperCase()}`;
  return {
    sceneId,
    sceneNumber: String(order),
    headingType,
    location: location.trim().toUpperCase(),
    timeOfDay: timeOfDay.trim().toUpperCase(),
    headingText,
    order,
    elements: [makeBlockElement("scene", headingText, 0)]
  };
}

function renderSceneList() {
  sceneList.innerHTML = "";
  scenes.forEach((scene, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `scene-item${scene.sceneId === activeSceneId ? " active" : ""}`;
    button.draggable = true;
    button.dataset.sceneId = scene.sceneId;
    button.innerHTML = `<span class="scene-item-number">${index + 1}.</span>`;
    const text = document.createElement("span");
    text.textContent = `${scene.location || "Untitled"}${scene.timeOfDay ? ` - ${scene.timeOfDay}` : ""}`;
    button.append(text);
    button.addEventListener("click", () => {
      activeSceneId = scene.sceneId;
      renderSceneList();
      renderPages();
    });
    button.addEventListener("contextmenu", (event) => {
      event.preventDefault();
      const action = window.prompt("Scene action: type DUPLICATE or DELETE", "");
      if (!action) return;
      if (action.trim().toUpperCase() === "DELETE") removeScene(scene.sceneId);
      if (action.trim().toUpperCase() === "DUPLICATE") duplicateScene(scene.sceneId);
    });
    button.addEventListener("dblclick", () => editScene(scene.sceneId));
    button.addEventListener("dragstart", (event) => event.dataTransfer.setData("text/plain", scene.sceneId));
    button.addEventListener("dragover", (event) => event.preventDefault());
    button.addEventListener("drop", (event) => {
      event.preventDefault();
      reorderScenes(event.dataTransfer.getData("text/plain"), scene.sceneId);
    });
    sceneList.append(button);
  });
}

async function reorderScenes(sourceId, targetId) {
  if (sourceId === targetId) return;
  history.checkpoint(snapshot());
  const sourceIndex = scenes.findIndex((scene) => scene.sceneId === sourceId);
  const targetIndex = scenes.findIndex((scene) => scene.sceneId === targetId);
  const [moved] = scenes.splice(sourceIndex, 1);
  scenes.splice(targetIndex, 0, moved);
  scenes.forEach((scene, index) => {
    scene.order = index + 1;
    scene.sceneNumber = String(index + 1);
  });
  renderSceneList();
  for (const scene of scenes) await saveScene(user.uid, projectId, scene);
  markDirty();
}

async function removeScene(sceneId) {
  if (scenes.length <= 1) return;
  if (!window.confirm("Delete this scene and all of its screenplay elements?")) return;
  history.checkpoint(snapshot());
  await deleteScene(user.uid, projectId, sceneId);
  scenes = scenes.filter((scene) => scene.sceneId !== sceneId);
  scenes.forEach((scene, index) => {
    scene.order = index + 1;
    scene.sceneNumber = String(index + 1);
  });
  activeSceneId = scenes[0].sceneId;
  renderSceneList();
  renderPages();
  markDirty();
}

async function duplicateScene(sceneId) {
  const sourceIndex = scenes.findIndex((scene) => scene.sceneId === sceneId);
  if (sourceIndex < 0) return;
  history.checkpoint(snapshot());
  const source = scenes[sourceIndex];
  const copy = {
    ...source,
    sceneId: crypto.randomUUID(),
    sceneNumber: String(source.order + 1),
    order: source.order + 1,
    elements: source.elements.map((element) => ({
      ...element,
      elementId: crypto.randomUUID()
    }))
  };
  scenes.splice(sourceIndex + 1, 0, copy);
  scenes.forEach((scene, index) => {
    scene.order = index + 1;
    scene.sceneNumber = String(index + 1);
  });
  await saveScene(user.uid, projectId, copy);
  await saveAllElements(user.uid, projectId, copy.sceneId, copy.elements);
  activeSceneId = copy.sceneId;
  renderSceneList();
  renderPages();
  markDirty();
}

function editScene(sceneId) {
  const scene = scenes.find((item) => item.sceneId === sceneId);
  if (!scene) return;
  const form = document.querySelector("#scene-form");
  form.elements.headingType.value = scene.headingType;
  form.elements.location.value = scene.location;
  form.elements.timeOfDay.value = scene.timeOfDay;
  document.querySelector("#scene-dialog-error").textContent = "";
  sceneDialog.dataset.editingSceneId = sceneId;
  document.querySelector("#scene-form button[type='submit']").textContent = "Save scene";
  sceneDialog.showModal();
  form.elements.location.focus();
}

function escapeHtml(value) {
  const node = document.createElement("span");
  node.textContent = value || "";
  return node.innerHTML;
}

function renderPages() {
  pages.innerHTML = "";

  const pageSize = project.pageSize || "LETTER";
  const titlePage = document.createElement("section");
  titlePage.className = `screenplay-page${pageSize === "A4" ? " a4" : ""}`;
  titlePage.dataset.page = "title";
  const titleContent = document.createElement("div");
  titleContent.className = "title-page-content";
  titleContent.innerHTML = `<div>${escapeHtml(project.title)}</div><div class="title-author">Written by</div><div>${escapeHtml(project.author)}</div>`;
  if (project.titlePage?.contact) {
    const contact = document.createElement("div");
    contact.textContent = project.titlePage.contact;
    contact.style.marginTop = "1.5in";
    titleContent.append(contact);
  }
  if (project.titlePage?.draftDate || project.titlePage?.copyright) {
    const footer = document.createElement("div");
    footer.style.marginTop = ".25in";
    footer.textContent = [project.titlePage.draftDate, project.titlePage.copyright].filter(Boolean).join("  |  ");
    titleContent.append(footer);
  }
  titlePage.append(titleContent);
  pages.append(titlePage);

  const combinedElements = scenes.flatMap((scene) => scene.elements);
  const pageGroups = paginateElements(combinedElements, pageSize);
  pageGroups.forEach((elementGroup, pageIndex) => {
    const page = document.createElement("section");
    page.className = `screenplay-page${pageSize === "A4" ? " a4" : ""}`;
    page.dataset.page = String(pageIndex + 1);
    const number = document.createElement("div");
    number.className = "screenplay-page-number";
    number.textContent = String(pageIndex + 1);
    page.append(number);
    const content = document.createElement("div");
    content.className = "screenplay-page-content";
    elementGroup.forEach((element) => {
      const ownerScene = scenes.find((scene) => scene.elements.includes(element));
      if (ownerScene) content.append(createBlock(element, ownerScene.sceneId));
    });
    page.append(content);
    pages.append(page);
  });
}

function createBlock(element, sceneId) {
  const block = document.createElement("div");
  block.className = `screenplay-block element-${element.type}`;
  block.contentEditable = "true";
  block.spellcheck = true;
  block.dataset.elementId = element.elementId;
  block.textContent = element.text;
  block.setAttribute("aria-label", ELEMENT_LABELS[element.type] || "Screenplay text");

  block.addEventListener("beforeinput", () => {
    history.checkpoint(snapshot());
  });
  block.addEventListener("input", () => {
    element.text = normalizeElementType(element.type, block.textContent);
    if (element.type === "character") block.textContent = element.text;
    element.updatedAt = new Date();
    markDirty();
  });
  block.addEventListener("focus", () => {
    if (activeSceneId === sceneId) return;
    activeSceneId = sceneId;
    renderSceneList();
  });
  block.addEventListener("keydown", (event) => handleBlockKeydown(event, element, block, sceneId));
  block.addEventListener("click", (event) => {
    if (event.ctrlKey || event.metaKey) openPickerFor(element.elementId, sceneId);
  });
  return block;
}

function handleBlockKeydown(event, element, block, sceneId) {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    openPickerFor(element.elementId, sceneId);
  } else if (event.key === "Enter" && event.shiftKey) {
    return;
  } else if (event.key === "Tab") {
    event.preventDefault();
    openPickerFor(element.elementId, sceneId);
  } else if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
    event.preventDefault();
    openPickerFor(element.elementId, sceneId);
  } else if (event.key === "Backspace" && block.textContent === "") {
    event.preventDefault();
    removeElement(element.elementId, sceneId);
  }
}

function openPickerFor(elementId, sceneId = activeSceneId) {
  const scene = scenes.find((item) => item.sceneId === sceneId);
  if (!scene) return;
  activeSceneId = sceneId;
  renderSceneList();
  const element = scene.elements.find((item) => item.elementId === elementId);
  if (!element) return;
  pickerAnchorId = elementId;
  elementPicker.dataset.sceneId = sceneId;
  const block = pages.querySelector(`[data-element-id="${CSS.escape(elementId)}"]`);
  if (!block) return;
  const rect = block.getBoundingClientRect();
  renderNextElementPicker(element.type, elementPicker, (type) => insertElementAfter(elementId, type, sceneId));
  elementPicker.hidden = false;
  elementPicker.style.left = `${Math.min(rect.left, window.innerWidth - 220)}px`;
  elementPicker.style.top = `${Math.min(rect.bottom + 4, window.innerHeight - 260)}px`;
  const actions = [
    ["Duplicate", () => duplicateElement(elementId, sceneId)],
    ["Move up", () => moveElement(elementId, -1, sceneId)],
    ["Move down", () => moveElement(elementId, 1, sceneId)],
    ["Delete", () => removeElement(elementId, sceneId)]
  ];
  const actionHeading = document.createElement("div");
  actionHeading.className = "picker-group-label";
  actionHeading.textContent = "Block actions";
  elementPicker.append(actionHeading);
  actions.forEach(([label, action]) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.addEventListener("click", () => {
      elementPicker.hidden = true;
      action();
    });
    elementPicker.append(button);
  });
  elementPicker.querySelector("button")?.focus();
}

function insertElementAfter(elementId, type, sceneId = activeSceneId) {
  elementPicker.hidden = true;
  if (type === "scene") {
    activeSceneId = sceneId;
    pickerAnchorId = elementId;
    sceneDialog.showModal();
    document.querySelector("#scene-location").focus();
    return;
  }

  const scene = scenes.find((item) => item.sceneId === sceneId);
  if (!scene) return;
  const index = scene.elements.findIndex((element) => element.elementId === elementId);
  if (index < 0) return;

  if (type === "dialogue" || type === "parenthetical") {
    const sequenceStart = [...scene.elements.slice(0, index + 1)].reverse().find((element) =>
      element.type === "character" || element.type === "scene" || element.type === "action"
    );
    if (type === "dialogue" && sequenceStart?.type !== "character") {
      return openPickerFor(elementId, sceneId);
    }
  }

  history.checkpoint(snapshot());
  const order = index + 1;
  const inserted = makeBlockElement(type, "", order);
  scene.elements.splice(order, 0, inserted);
  scene.elements.forEach((element, elementIndex) => { element.order = elementIndex; });
  renderPages();
  markDirty();
  requestAnimationFrame(() => {
    pages.querySelector(`[data-element-id="${CSS.escape(inserted.elementId)}"]`)?.focus();
  });
}

function removeElement(elementId, sceneId = activeSceneId) {
  const scene = scenes.find((item) => item.sceneId === sceneId);
  if (!scene) return;
  if (scene.elements.length <= 1) return;
  const index = scene.elements.findIndex((element) => element.elementId === elementId);
  if (index < 0) return;
  history.checkpoint(snapshot());
  scene.elements.splice(index, 1);
  scene.elements.forEach((element, elementIndex) => { element.order = elementIndex; });
  renderPages();
  markDirty();
}

function duplicateElement(elementId, sceneId = activeSceneId) {
  const scene = scenes.find((item) => item.sceneId === sceneId);
  if (!scene) return;
  const index = scene.elements.findIndex((element) => element.elementId === elementId);
  if (index < 0) return;
  history.checkpoint(snapshot());
  const copy = { ...scene.elements[index], elementId: crypto.randomUUID(), text: scene.elements[index].text };
  scene.elements.splice(index + 1, 0, copy);
  scene.elements.forEach((element, elementIndex) => { element.order = elementIndex; });
  renderPages();
  markDirty();
}

function moveElement(elementId, offset, sceneId = activeSceneId) {
  const scene = scenes.find((item) => item.sceneId === sceneId);
  if (!scene) return;
  const index = scene.elements.findIndex((element) => element.elementId === elementId);
  const target = index + offset;
  if (index < 0 || target < 0 || target >= scene.elements.length) return;
  history.checkpoint(snapshot());
  const [element] = scene.elements.splice(index, 1);
  scene.elements.splice(target, 0, element);
  scene.elements.forEach((item, elementIndex) => { item.order = elementIndex; });
  renderPages();
  markDirty();
}

async function addScene() {
  delete sceneDialog.dataset.editingSceneId;
  document.querySelector("#scene-form button[type='submit']").textContent = "Add scene";
  document.querySelector("#scene-form").reset();
  sceneDialog.showModal();
  document.querySelector("#scene-location").focus();
}

document.querySelector("#scene-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const headingType = form.elements.headingType.value;
  const location = form.elements.location.value.trim();
  const timeOfDay = form.elements.timeOfDay.value.trim();
  if (!location || !timeOfDay) {
    document.querySelector("#scene-dialog-error").textContent = "Location and time of day are required.";
    return;
  }
  const editingSceneId = sceneDialog.dataset.editingSceneId;
  if (editingSceneId) {
    history.checkpoint(snapshot());
    const scene = scenes.find((item) => item.sceneId === editingSceneId);
    scene.headingType = headingType;
    scene.location = location.toUpperCase();
    scene.timeOfDay = timeOfDay.toUpperCase();
    scene.headingText = `${headingType} ${scene.location} - ${scene.timeOfDay}`;
    const heading = scene.elements.find((element) => element.type === "scene");
    if (heading) heading.text = scene.headingText;
    await saveScene(user.uid, projectId, scene);
    await saveAllElements(user.uid, projectId, scene.sceneId, scene.elements);
    delete sceneDialog.dataset.editingSceneId;
    document.querySelector("#scene-form button[type='submit']").textContent = "Add scene";
    sceneDialog.close();
    form.reset();
    renderSceneList();
    renderPages();
    setSaveStatus("Saved", "saved");
    return;
  }
  history.checkpoint(snapshot());
  const scene = createSceneData(headingType, location, timeOfDay, scenes.length + 1);
  scenes.push(scene);
  activeSceneId = scene.sceneId;
  await saveScene(user.uid, projectId, scene);
  await saveAllElements(user.uid, projectId, scene.sceneId, scene.elements);
  sceneDialog.close();
  form.reset();
  renderSceneList();
  renderPages();
  markDirty();
});

document.querySelector("#scene-dialog-cancel").addEventListener("click", () => {
  delete sceneDialog.dataset.editingSceneId;
  document.querySelector("#scene-form button[type='submit']").textContent = "Add scene";
  sceneDialog.close();
});
document.querySelector("#add-scene-button").addEventListener("click", addScene);

document.querySelector("#undo-button").addEventListener("click", undo);
document.querySelector("#redo-button").addEventListener("click", redo);
document.querySelector("#theme-button").addEventListener("click", () => toggleTheme());
document.querySelector("#back-button").addEventListener("click", () => {
  if (isDirty) autosave.flush();
  window.location.href = "./projects.html";
});

function undo() {
  const restored = history.undo(snapshot());
  if (restored) restore(restored);
}

function redo() {
  const restored = history.redo(snapshot());
  if (restored) restore(restored);
}

document.querySelector("#settings-button").addEventListener("click", () => {
  const form = document.querySelector("#settings-form");
  form.elements.title.value = project.title;
  form.elements.author.value = project.author;
  form.elements.format.value = project.format;
  form.elements.logline.value = project.logline || "";
  form.elements.pageSize.value = project.pageSize || "LETTER";
  form.elements.contact.value = project.titlePage?.contact || "";
  form.elements.draftDate.value = project.titlePage?.draftDate || "";
  form.elements.copyright.value = project.titlePage?.copyright || "";
  settingsDialog.showModal();
});

document.querySelector("#settings-cancel").addEventListener("click", () => settingsDialog.close());
document.querySelector("#settings-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  project.title = form.elements.title.value.trim();
  project.author = form.elements.author.value.trim();
  project.format = form.elements.format.value.trim();
  project.logline = form.elements.logline.value.trim();
  project.pageSize = form.elements.pageSize.value;
  project.titlePage = {
    contact: form.elements.contact.value.trim(),
    draftDate: form.elements.draftDate.value.trim(),
    copyright: form.elements.copyright.value.trim()
  };
  titleElement.textContent = project.title;
  settingsDialog.close();
  renderPages();
  try {
    await persistProjectMetadata();
    setSaveStatus("Saved", "saved");
  } catch (error) {
    setSaveStatus("Save failed", "failed");
  }
});

const findDialog = document.querySelector("#find-dialog");
const findForm = document.querySelector("#find-form");
let searchMatches = [];
let searchMatchIndex = -1;

function openFindDialog() {
  findDialog.showModal();
  findForm.elements.query.select();
}

function updateSearch() {
  const term = findForm.elements.query.value;
  searchMatches = findMatches(scenes, term);
  searchMatchIndex = searchMatches.length ? 0 : -1;
  document.querySelector("#find-count").textContent =
    searchMatches.length ? `${searchMatches.length} match${searchMatches.length === 1 ? "" : "es"}` : "";
  if (searchMatchIndex >= 0) navigateToMatch();
}

function navigateToMatch(direction = 0) {
  if (!searchMatches.length) return;
  searchMatchIndex = (searchMatchIndex + direction + searchMatches.length) % searchMatches.length;
  const match = searchMatches[searchMatchIndex];
  activeSceneId = match.sceneId;
  renderSceneList();
  renderPages();
  requestAnimationFrame(() => {
    const block = pages.querySelector(`[data-element-id="${CSS.escape(match.elementId)}"]`);
    if (block) {
      block.focus();
      block.scrollIntoView({ block: "center" });
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(block);
      selection.removeAllRanges();
      selection.addRange(range);
    }
  });
  document.querySelector("#find-count").textContent = `${searchMatchIndex + 1} of ${searchMatches.length}`;
}

findForm.elements.query.addEventListener("input", updateSearch);
document.querySelector("#find-next").addEventListener("click", () => navigateToMatch(1));
document.querySelector("#find-previous").addEventListener("click", () => navigateToMatch(-1));
document.querySelector("#find-close").addEventListener("click", () => findDialog.close());
document.querySelector("#find-button").addEventListener("click", openFindDialog);

document.querySelector("#replace-one").addEventListener("click", () => {
  if (searchMatchIndex < 0) return;
  const match = searchMatches[searchMatchIndex];
  const scene = scenes.find((item) => item.sceneId === match.sceneId);
  const element = scene?.elements.find((item) => item.elementId === match.elementId);
  if (!element) return;
  history.checkpoint(snapshot());
  element.text = element.text.replace(findForm.elements.query.value, findForm.elements.replacement.value);
  activeSceneId = scene.sceneId;
  renderPages();
  markDirty();
  updateSearch();
});

document.querySelector("#replace-all").addEventListener("click", () => {
  const term = findForm.elements.query.value;
  if (!term) return;
  history.checkpoint(snapshot());
  scenes = replaceAll(scenes, term, findForm.elements.replacement.value);
  renderPages();
  markDirty();
  updateSearch();
  persistAllScenes().catch(() => setSaveStatus("Save failed", "failed"));
});

const charactersDialog = document.querySelector("#characters-dialog");
const characterList = document.querySelector("#character-list");
let selectedCharacter = "";

function openCharactersDialog() {
  const allElements = scenes.flatMap((scene) => scene.elements);
  const characters = collectCharacters(allElements);
  characterList.innerHTML = "";
  characters.forEach((character) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "character-option";
    button.textContent = `${character.name} (${character.appearances})`;
    button.addEventListener("click", () => {
      selectedCharacter = character.name;
      characterList.querySelectorAll(".character-option").forEach((item) => item.classList.remove("active"));
      button.classList.add("active");
      document.querySelector("#character-rename").value = character.name;
    });
    characterList.append(button);
  });
  charactersDialog.showModal();
}

document.querySelector("#characters-button").addEventListener("click", openCharactersDialog);
document.querySelector("#characters-close").addEventListener("click", () => charactersDialog.close());
document.querySelector("#characters-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const nextName = document.querySelector("#character-rename").value.trim();
  if (!selectedCharacter || !nextName) {
    document.querySelector("#character-error").textContent = "Select a character and enter a name.";
    return;
  }
  history.checkpoint(snapshot());
  scenes = scenes.map((scene) => ({
    ...scene,
    elements: renameCharacter(scene.elements, selectedCharacter, nextName)
  }));
  document.querySelector("#character-error").textContent = "";
  renderPages();
  markDirty();
  persistAllScenes().catch(() => setSaveStatus("Save failed", "failed"));
  charactersDialog.close();
});

document.querySelector("#fullscreen-button").addEventListener("click", async () => {
  const shell = document.querySelector("#app");
  shell.classList.toggle("fullscreen-mode");
  if (!document.fullscreenElement) {
    try {
      await document.documentElement.requestFullscreen();
    } catch (_) {}
  } else {
    await document.exitFullscreen();
  }
});

document.querySelector("#zoom-select").addEventListener("change", (event) => {
  const zoom = Number(event.target.value);
  pages.querySelectorAll(".screenplay-page").forEach((page) => {
    page.style.transform = `scale(${zoom})`;
  });
});

const exportDialog = document.querySelector("#export-dialog");
document.querySelector("#export-button").addEventListener("click", () => exportDialog.showModal());
document.querySelector("#export-close").addEventListener("click", () => exportDialog.close());
document.querySelector("#export-pdf").addEventListener("click", () => printScreenplay());
document.querySelector("#export-fountain").addEventListener("click", () => {
  downloadText(
    safeFilename(project.title, "fountain"),
    serializeFountain(project, scenes),
    "text/plain;charset=utf-8"
  );
});
document.querySelector("#export-text").addEventListener("click", () => {
  downloadText(
    safeFilename(project.title, "txt"),
    serializePlainText(project, scenes),
    "text/plain;charset=utf-8"
  );
});

const importFile = document.querySelector("#import-fountain-file");
document.querySelector("#import-fountain").addEventListener("click", () => importFile.click());
importFile.addEventListener("change", async () => {
  const file = importFile.files[0];
  if (!file) return;
  if (!window.confirm("Import this file and replace the current screenplay? This cannot be undone.")) {
    importFile.value = "";
    return;
  }

  try {
    const text = await file.text();
    const parsed = parseFountain(text);
    if (parsed.metadata.title) project.title = parsed.metadata.title;
    if (parsed.metadata.author) project.author = parsed.metadata.author;
    if (parsed.metadata.logline) project.logline = parsed.metadata.logline;

    for (const scene of [...scenes]) {
      await deleteScene(user.uid, projectId, scene.sceneId);
    }
    scenes = parsed.scenes;
    activeSceneId = scenes[0].sceneId;
    for (const scene of scenes) {
      await saveScene(user.uid, projectId, scene);
      await saveAllElements(user.uid, projectId, scene.sceneId, scene.elements);
    }
    await persistProjectMetadata();
    titleElement.textContent = project.title;
    document.title = `${project.title} - Veleriox`;
    renderSceneList();
    renderPages();
    setSaveStatus("Saved", "saved");
    exportDialog.close();
  } catch (error) {
    window.alert(`Import failed: ${error.message || "The file could not be validated."}`);
  } finally {
    importFile.value = "";
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    elementPicker.hidden = true;
  }
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
    event.preventDefault();
    event.shiftKey ? redo() : undo();
  } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
    event.preventDefault();
    autosave.flush();
  } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "f") {
    event.preventDefault();
    openFindDialog();
  } else if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
    event.preventDefault();
    if (pickerAnchorId) openPickerFor(pickerAnchorId);
  }
});

window.addEventListener("beforeunload", (event) => {
  if (!isDirty) return;
  event.preventDefault();
  event.returnValue = "";
});

window.addEventListener("offline", () => setSaveStatus("Offline", "offline"));
window.addEventListener("online", () => markDirty());

try {
  await load();
} catch (error) {
  editorError.hidden = false;
  editorError.textContent = `Unable to open this screenplay: ${formatError(error)}`;
  setSaveStatus("Load failed", "failed");
}
