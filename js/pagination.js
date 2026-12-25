const PAGE_HEIGHT_PX = 864;
const LINE_HEIGHT_PX = 16;

function estimateHeight(element) {
  const text = element.text || "";
  const widths = {
    scene: 624,
    action: 624,
    character: 374,
    dialogue: 336,
    parenthetical: 240,
    transition: 624,
    shot: 624,
    general: 624,
    "character-extension": 374,
    "dual-dialogue": 624
  };
  const width = widths[element.type] || 624;
  const chars = Math.max(1, Math.floor(width / 7.2));
  const wrappedLines = text
    .split("\n")
    .reduce((sum, line) => sum + Math.max(1, Math.ceil((line.length || 1) / chars)), 0);
  let height = wrappedLines * LINE_HEIGHT_PX;

  if (element.type === "scene") height += 36;
  if (element.type === "action" || element.type === "dialogue" || element.type === "general") height += 12;
  if (element.type === "character") height += 12;
  if (element.type === "parenthetical") height += 12;
  if (element.type === "transition" || element.type === "shot") height += 24;
  return height;
}

export function paginateElements(elements, pageSize = "LETTER") {
  if (!elements.length) return [[]];

  const pages = [];
  let page = [];
  let used = 0;

  for (let index = 0; index < elements.length; index++) {
    const element = elements[index];
    let blockHeight = estimateHeight(element);

    if (element.type === "character") {
      const next = elements[index + 1];
      if (next) blockHeight += estimateHeight(next);
    }

    if (element.type === "scene" && index > 0 && used > 0) {
      const next = elements[index + 1];
      if (next && used + blockHeight + estimateHeight(next) > PAGE_HEIGHT_PX) {
        pages.push(page);
        page = [];
        used = 0;
      }
    }

    if (used > 0 && used + blockHeight > PAGE_HEIGHT_PX) {
      pages.push(page);
      page = [];
      used = 0;
    }

    page.push(element);
    used += estimateHeight(element);
  }

  if (page.length) pages.push(page);
  return pages;
}
