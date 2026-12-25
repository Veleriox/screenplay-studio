export function serializeFountain(project, scenes) {
  const lines = [
    `Title: ${project.title || "Untitled"}`,
    `Credit: Written by`,
    `Author: ${project.author || ""}`,
    project.logline ? `Notes: ${project.logline}` : "",
    ""
  ];

  scenes.forEach((scene, sceneIndex) => {
    if (sceneIndex > 0) lines.push("");
    scene.elements.forEach((element) => {
      const text = (element.text || "").trim();
      if (!text) return;
      switch (element.type) {
        case "scene":
          lines.push(text.toUpperCase());
          break;
        case "character":
          lines.push(text.toUpperCase());
          break;
        case "character-extension":
          lines.push(text.toUpperCase());
          break;
        case "dialogue":
          lines.push(text);
          break;
        case "parenthetical":
          lines.push(`(${text.replace(/^\(|\)$/g, "")})`);
          break;
        case "transition":
          lines.push(text.toUpperCase());
          break;
        case "shot":
          lines.push(text.toUpperCase());
          break;
        case "dual-dialogue":
          lines.push(text);
          break;
        default:
          lines.push(text);
          break;
      }
      lines.push("");
    });
  });

  return lines.join("\n").trimEnd() + "\n";
}

export function serializePlainText(project, scenes) {
  const lines = [project.title || "Untitled", `Written by ${project.author || ""}`, ""];
  scenes.forEach((scene) => {
    scene.elements.forEach((element) => {
      if (element.text) lines.push(element.text);
    });
  });
  return lines.join("\n");
}

export function parseFountain(text) {
  if (!text || !text.trim()) throw new Error("The selected file is empty.");
  if (text.length > 5_000_000) throw new Error("The Fountain file is too large.");

  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const metadata = {};
  let elementOrder = 0;
  let pendingCharacter = null;
  let inBoneyard = false;

  const headings = /^(INT\.|EXT\.|INT\.\/EXT\.|I\/E)\b/i;
  const transitions = /^(CUT TO:|FADE OUT\.|FADE IN:|DISSOLVE TO:|SMASH CUT TO:|MATCH CUT TO:|TIME CUT TO:|MONTAGE|END MONTAGE)$/i;
  const parsedScenes = [];
  let currentScene = null;

  lines.forEach((rawLine) => {
    const line = rawLine.trim();
    if (line.startsWith("/*")) inBoneyard = true;
    if (inBoneyard) {
      if (line.includes("*/")) inBoneyard = false;
      return;
    }
    if (!line) {
      pendingCharacter = null;
      return;
    }
    if (/^Title:\s*/i.test(line)) {
      metadata.title = line.replace(/^Title:\s*/i, "").trim();
      return;
    }
    if (/^Author:\s*/i.test(line) || /^Credit:\s*Written by/i.test(line)) {
      const match = line.match(/^Author:\s*(.*)$/i);
      if (match) metadata.author = match[1].trim();
      return;
    }
    if (/^Notes:\s*/i.test(line)) {
      metadata.logline = line.replace(/^Notes:\s*/i, "").trim();
      return;
    }

    let type = "action";
    let value = line;
    if (headings.test(line)) type = "scene";
    else if (transitions.test(line)) type = "transition";
    else if (/^\.[A-Z0-9]/.test(line)) type = "shot";
    else if (/^\[(.*?)\]$/.test(line)) type = "shot";
    else if (/^\(.*\)$/.test(line)) type = "parenthetical";
    else if (/^[A-Z][A-Z0-9 \-'().]*$/.test(line) && line.length <= 40) {
      type = "character";
      pendingCharacter = value;
    } else if (pendingCharacter) type = "dialogue";

    if (type === "shot" && value.startsWith(".")) value = value.slice(1);
    if (type === "parenthetical") value = value.replace(/^\(|\)$/g, "");

    const normalized = type === "character" || type === "scene" || type === "transition"
      ? value.toUpperCase()
      : value;

    if (type === "scene") {
      const match = normalized.match(/^((?:INT\.|EXT\.|INT\.\/EXT\.|I\/E)\s*)(.*?)(?:\s+-\s+(DAY|NIGHT|MORNING|EVENING|AFTERNOON|LATER|CONTINUOUS|SAME TIME|DAWN|DUSK))?$/i);
      const sceneId = crypto.randomUUID();
      currentScene = {
        sceneId,
        sceneNumber: String(parsedScenes.length + 1),
        headingType: (match?.[1] || "INT.").trim(),
        location: (match?.[2] || "SCENE").trim().toUpperCase(),
        timeOfDay: (match?.[3] || "DAY").toUpperCase(),
        headingText: normalized,
        order: parsedScenes.length,
        elements: []
      };
      parsedScenes.push(currentScene);
    }

    if (!currentScene) {
      currentScene = {
        sceneId: crypto.randomUUID(),
        sceneNumber: "1",
        headingType: "INT.",
        location: "SCENE",
        timeOfDay: "DAY",
        headingText: "INT. SCENE - DAY",
        order: 0,
        elements: []
      };
      parsedScenes.push(currentScene);
    }

    currentScene.elements.push({
      elementId: crypto.randomUUID(),
      type,
      text: normalized,
      order: elementOrder++,
      characterId: type === "character" ? normalized : null,
      extension: null
    });
  });

  if (!parsedScenes.length) throw new Error("No valid screenplay elements were found.");
  parsedScenes.forEach((scene) => {
    scene.elements.forEach((element, index) => { element.order = index; });
  });
  return { metadata, scenes: parsedScenes };
}
