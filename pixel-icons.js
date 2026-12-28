(() => {
  const SYMBOL_ICONS = Object.freeze({
    "✿": "flower",
    "❀": "flower",
    "❋": "flower",
    "☀": "sun",
    "☁": "cloud",
    "✓": "checklist",
    "◷": "clock",
    "⌛": "clock",
    "♧": "tree",
    "♣": "tree",
    "❧": "leaf",
    "♥": "berry",
    "♡": "berry",
    "✦": "sparkle",
    "✧": "sparkle",
    "★": "trophy",
    "◌": "sparkle",
    "☾": "sparkle",
    "☂": "leaf",
    "▣": "bag",
    "⋈": "flower",
    "◎": "clock",
    "◡": "leaf",
    "⌒": "leaf",
    "↻": "clock",
    "♠": "flower",
    "⌃": "leaf",
  });
  const ICONS = new Set([
    "sun", "cloud", "checklist", "clock", "tree", "berry", "frog", "trophy",
    "flower", "sparkle", "coin", "home", "bag", "leaf", "calendar", "settings",
  ]);

  function create(name, className = "pixel-icon") {
    if (!ICONS.has(name)) {
      throw new TypeError(`Unknown BloomList pixel icon: ${name}`);
    }

    const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    icon.setAttribute("class", className);
    icon.setAttribute("viewBox", "0 0 16 16");
    icon.setAttribute("aria-hidden", "true");
    icon.setAttribute("focusable", "false");
    const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
    use.setAttribute("href", `pixel-art-icons.svg#${name}`);
    icon.append(use);
    return icon;
  }

  window.BloomIcons = Object.freeze({
    create,
    forSymbol(symbol) {
      return SYMBOL_ICONS[symbol] || "sparkle";
    },
  });
})();
