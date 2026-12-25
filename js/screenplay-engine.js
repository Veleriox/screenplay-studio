import { ELEMENT_LABELS, NEXT_ELEMENTS, createElement, formatCharacterName } from "./elements.js?v=editor-fix-3";

export function normalizeElementType(type, text) {
  if (type === "character") return formatCharacterName(text);
  if (type === "scene") return text.trim().toUpperCase();
  if (type === "transition") return text.trim().toUpperCase();
  return text;
}

export function renderNextElementPicker(type, container, callback) {
  container.innerHTML = "";
  const heading = document.createElement("div");
  heading.className = "picker-group-label";
  heading.textContent = "Next element";
  container.append(heading);
  const suggestions = NEXT_ELEMENTS[type] || ["action", "character", "scene"];
  suggestions.forEach((suggestion, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.role = "menuitem";
    button.dataset.type = suggestion;
    button.textContent = ELEMENT_LABELS[suggestion];
    button.className = index === 0 ? "active" : "";
    button.addEventListener("click", () => callback(suggestion));
    container.append(button);
  });
}

export function makeBlockElement(type, text = "", order = 0, extra = {}) {
  return createElement(type, normalizeElementType(type, text), order, extra);
}
