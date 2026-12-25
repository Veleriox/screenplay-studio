export const ELEMENT_TYPES = [
  "scene",
  "action",
  "character",
  "dialogue",
  "parenthetical",
  "transition",
  "shot",
  "general",
  "character-extension",
  "dual-dialogue"
];

export const ELEMENT_LABELS = {
  scene: "Scene Heading",
  action: "Action",
  character: "Character",
  dialogue: "Dialogue",
  parenthetical: "Parenthetical",
  transition: "Transition",
  shot: "Shot",
  general: "General",
  "character-extension": "Character Extension",
  "dual-dialogue": "Dual Dialogue"
};

export const NEXT_ELEMENTS = {
  scene: ["action", "shot", "character", "transition"],
  action: ["action", "character", "scene", "shot", "transition"],
  character: ["dialogue", "parenthetical"],
  dialogue: ["dialogue", "parenthetical", "character", "action", "scene", "transition"],
  parenthetical: ["dialogue"],
  transition: ["scene", "action", "shot"],
  shot: ["action", "character", "transition", "shot"],
  general: ["general", "action", "character", "scene"],
  "character-extension": ["dialogue", "parenthetical"],
  "dual-dialogue": ["character", "action", "scene", "transition"]
};

export function createElement(type, text = "", order = 0, extra = {}) {
  return {
    elementId: extra.elementId || crypto.randomUUID(),
    type,
    text,
    order,
    characterId: extra.characterId || null,
    extension: extra.extension || null,
    createdAt: extra.createdAt || new Date(),
    updatedAt: extra.updatedAt || new Date()
  };
}

export function formatCharacterName(text) {
  return text.trim().replace(/\s+/g, " ").toUpperCase();
}
