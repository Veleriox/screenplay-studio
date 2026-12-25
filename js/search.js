export function findMatches(scenes, term) {
  if (!term) return [];
  const needle = term.toLowerCase();
  const matches = [];
  scenes.forEach((scene) => {
    scene.elements.forEach((element) => {
      const text = element.text || "";
      let offset = text.toLowerCase().indexOf(needle);
      while (offset !== -1) {
        matches.push({
          sceneId: scene.sceneId,
          elementId: element.elementId,
          offset,
          length: term.length,
          text: element.text
        });
        offset = text.toLowerCase().indexOf(needle, offset + term.length);
      }
    });
  });
  return matches;
}

export function replaceMatch(elements, sceneId, elementId, searchText, replacement) {
  return elements.map((scene) => {
    if (scene.sceneId !== sceneId) return scene;
    return {
      ...scene,
      elements: scene.elements.map((element) =>
        element.elementId === elementId
          ? { ...element, text: (element.text || "").replace(searchText, replacement) }
          : element
      )
    };
  });
}

export function replaceAll(scenes, searchText, replacement) {
  if (!searchText) return scenes;
  const escaped = searchText.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const expression = new RegExp(escaped, "gi");
  return scenes.map((scene) => ({
    ...scene,
    elements: scene.elements.map((element) => ({
      ...element,
      text: (element.text || "").replace(expression, replacement)
    }))
  }));
}
