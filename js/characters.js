export function collectCharacters(elements) {
  const names = new Map();
  elements.forEach((element) => {
    if (element.type !== "character") return;
    const name = element.text.trim().replace(/\s+/g, " ").toUpperCase();
    if (!name) return;
    names.set(name, (names.get(name) || 0) + 1);
  });
  return [...names.entries()].map(([name, appearances]) => ({ name, appearances }));
}

export function renameCharacter(elements, previousName, nextName) {
  const normalized = nextName.trim().replace(/\s+/g, " ").toUpperCase();
  return elements.map((element) =>
    element.type === "character" && element.text.trim().toUpperCase() === previousName.toUpperCase()
      ? { ...element, text: normalized }
      : element
  );
}
