(() => {
const COMPANION_STORAGE_KEY = "bloomlist.companion.v1";
const COMPANION_LOOKS = ["sage", "rose", "lavender"];
const WARDROBE_CATEGORIES = ["hats", "clothing", "accessories", "shoes", "effects"];
const WARDROBE_CATEGORY_LABELS = {
  hats: "Hat",
  clothing: "Clothing",
  accessories: "Accessory",
  shoes: "Shoes",
  effects: "Effect",
};
const COMPANION_ACHIEVEMENTS = [
  { id: "first-bloom", title: "First Bloom", description: "You completed your first little task.", type: "tasks", threshold: 1, symbol: "✿" },
  { id: "five-wins", title: "Five Little Wins", description: "Five tasks made it across the finish line.", type: "tasks", threshold: 5, symbol: "✦" },
  { id: "growing-together", title: "Growing Together", description: "You completed twenty tasks at your own pace.", type: "tasks", threshold: 20, symbol: "❀" },
  { id: "forest-friend", title: "Forest Friend", description: "Your care helped grow a tree.", type: "trees", threshold: 1, symbol: "♧" },
  { id: "little-grove", title: "A Little Grove", description: "Five trees are growing in your forest.", type: "trees", threshold: 5, symbol: "✧" },
];
const DEFAULT_COMPANION = {
  name: "Moss",
  look: "sage",
  completedTaskIds: [],
  treesGrown: 0,
  pose: "calm",
  position: null,
  hidden: false,
  equipped: { hats: null, clothing: null, accessories: null, shoes: null, effects: null },
};
const companionDock = document.querySelector("#companion-dock");
const companionBubble = document.querySelector("#companion-bubble");
const companionMessage = document.querySelector("#companion-message");
const companionCharacter = document.querySelector("#companion-character");
const companionRestore = document.querySelector("#companion-restore");
const companionNameInput = document.querySelector("#companion-name");
const companionNameLabel = document.querySelector("#companion-name-label");
const companionLookSelect = document.querySelector("#companion-look");
const companionSettingsForm = document.querySelector("#companion-settings-form");
const companionAchievementCount = document.querySelector("#companion-achievement-count");
const companionAchievementList = document.querySelector("#companion-achievement-list");
const companionAchievementEmpty = document.querySelector("#companion-achievement-empty");
const mossPreview = document.querySelector("#moss-wardrobe-preview");
const mossPreviewName = document.querySelector("#moss-preview-name");
const mossPreviewMood = document.querySelector("#moss-preview-mood");
const mossNameInput = document.querySelector("#moss-name-input");
const mossLookSelect = document.querySelector("#moss-look-select");
const mossSaveButton = document.querySelector("#moss-save-settings");
const mossEquippedSummary = document.querySelector("#moss-equipped-summary");
const mossWardrobeItems = document.querySelector("#moss-wardrobe-items");
const mossWardrobeStatus = document.querySelector("#moss-wardrobe-status");
const mossFruitBalance = document.querySelector("#moss-fruit-balance");
let wardrobeCategory = "hats";

let companion = loadCompanion();
let taskMessageIndex = 0;
let reactionTimeout;

function loadCompanion() {
  try {
    const saved = localStorage.getItem(COMPANION_STORAGE_KEY);
    if (!saved) {
      const initial = { ...DEFAULT_COMPANION, completedTaskIds: [], equipped: { ...DEFAULT_COMPANION.equipped } };
      const legacyAccessory = companionDock.dataset.accessory;
      if (window.BloomListForest.getWardrobeSnapshot().ownedWardrobeItems.includes(legacyAccessory)) {
        initial.equipped.accessories = legacyAccessory;
      }
      return initial;
    }
    const parsed = JSON.parse(saved);
    if (!parsed || typeof parsed !== "object") throw new TypeError("Saved companion settings must be an object.");
    const name = typeof parsed.name === "string" ? parsed.name.trim().slice(0, 16) : "";
    const ownedItems = new Set(window.BloomListForest.getWardrobeSnapshot().ownedWardrobeItems);
    const equipped = { ...DEFAULT_COMPANION.equipped };
    for (const category of WARDROBE_CATEGORIES) {
      const item = COMPANION_WARDROBE_CATALOG.find((entry) =>
        entry.id === parsed.equipped?.[category] &&
        entry.category === category &&
        ownedItems.has(entry.id)
      );
      if (item) equipped[category] = item.id;
    }
    const legacyAccessory = companionDock.dataset.accessory;
    if (!equipped.accessories && ownedItems.has(legacyAccessory)) equipped.accessories = legacyAccessory;
    return {
      name: name || DEFAULT_COMPANION.name,
      look: COMPANION_LOOKS.includes(parsed.look) ? parsed.look : DEFAULT_COMPANION.look,
      completedTaskIds: Array.isArray(parsed.completedTaskIds)
        ? [...new Set(parsed.completedTaskIds.filter((id) => typeof id === "string"))]
        : [],
      treesGrown: Number.isInteger(parsed.treesGrown) && parsed.treesGrown >= 0
        ? parsed.treesGrown
        : 0,
      pose: ["calm", "happy", "cozy"].includes(parsed.pose) ? parsed.pose : "calm",
      position: Number.isFinite(parsed.position?.left) && Number.isFinite(parsed.position?.top)
        ? { left: parsed.position.left, top: parsed.position.top }
        : null,
      hidden: parsed.hidden === true,
      equipped,
    };
  } catch (error) {
    console.error("Could not load companion settings.", error);
    return { ...DEFAULT_COMPANION };
  }
}

function saveCompanion() {
  try {
    localStorage.setItem(COMPANION_STORAGE_KEY, JSON.stringify(companion));
    return true;
  } catch (error) {
    console.error("Could not save companion settings.", error);
    return false;
  }
}

const MOSS_WARDROBE_ART = {
  "flower-crown": '<g class="moss-hat-art"><path d="M45 42Q80 49 115 42" fill="none" stroke="#688f68" stroke-width="4" stroke-linecap="round"/><g fill="#e99bb5" stroke="#fff4f7" stroke-width="1"><circle cx="53" cy="37" r="6"/><circle cx="67" cy="34" r="6"/><circle cx="81" cy="36" r="6"/><circle cx="96" cy="34" r="6"/><circle cx="108" cy="38" r="6"/></g><g fill="#f3d37b"><circle cx="53" cy="37" r="2"/><circle cx="67" cy="34" r="2"/><circle cx="81" cy="36" r="2"/><circle cx="96" cy="34" r="2"/><circle cx="108" cy="38" r="2"/></g></g>',
  "mushroom-hat": '<g class="moss-hat-art"><path d="M72 22Q80 17 88 22L92 48H68Z" fill="#f6e5c4" stroke="#c9a987" stroke-width="2"/><path d="M42 43Q47 21 80 20Q113 21 118 43Q99 51 80 49Q60 51 42 43Z" fill="#c97980" stroke="#a95766" stroke-width="2"/><g fill="#fff3dc"><circle cx="62" cy="34" r="4"/><circle cx="82" cy="28" r="4"/><circle cx="101" cy="36" r="4"/></g></g>',
  "witch-hat": '<g class="moss-hat-art"><path d="M47 44Q80 36 113 44L108 50Q80 45 52 50Z" fill="#6d5b91" stroke="#4e426e" stroke-width="2"/><path d="M58 42L80 8L104 44Q82 39 58 42Z" fill="#8172aa" stroke="#544775" stroke-width="2"/><path d="M66 39Q80 35 96 40L93 45Q79 42 68 45Z" fill="#e9b957"/></g>',
  "strawberry-hat": '<g class="moss-hat-art"><path d="M48 43Q53 25 80 26Q107 25 112 43Q106 52 80 49Q55 52 48 43Z" fill="#df7180" stroke="#b94d63" stroke-width="2"/><path d="M67 28Q63 18 70 17L80 25L87 16Q94 18 90 28Z" fill="#79a978"/><g fill="#ffe5a7"><ellipse cx="64" cy="37" rx="2" ry="3"/><ellipse cx="79" cy="33" rx="2" ry="3"/><ellipse cx="96" cy="38" rx="2" ry="3"/></g></g>',
  "bunny-ears": '<g class="moss-hat-art"><path d="M59 44Q48 3 62 8Q76 11 76 43Z" fill="#f6dce5" stroke="#d8aaba" stroke-width="2"/><path d="M84 43Q86 8 100 8Q114 12 99 47Z" fill="#f6dce5" stroke="#d8aaba" stroke-width="2"/><path d="M62 36Q55 15 62 14Q70 19 70 39ZM91 38Q95 16 101 15Q106 19 97 41Z" fill="#e99bb5"/></g>',
  "wizard-hat": '<g class="moss-hat-art"><path d="M48 45Q80 37 112 45L108 50H52Z" fill="#586b9b" stroke="#3f527e" stroke-width="2"/><path d="M59 43L78 7Q82 4 84 9L104 45Q80 39 59 43Z" fill="#697ead" stroke="#435985" stroke-width="2"/><path d="M76 30L79 35L84 36L80 39L81 44L77 41L73 44L74 39L70 36L75 35Z" fill="#f4d57d"/></g>',
  "pink-sweater": '<g class="moss-clothing-art"><path d="M39 91Q52 81 65 84L80 93L95 84Q109 81 121 92L116 135Q80 143 44 135Z" fill="#e994b4" stroke="#bb6988" stroke-width="2"/><path d="M69 89Q80 97 91 89" fill="none" stroke="#fff2f6" stroke-width="4"/><path d="M45 108L41 130M115 108L119 130" stroke="#c87493" stroke-width="5" stroke-linecap="round"/></g>',
  "garden-overalls": '<g class="moss-clothing-art"><path d="M44 100Q80 91 116 100L111 137Q80 143 49 137Z" fill="#83a9bb" stroke="#547b91" stroke-width="2"/><path d="M56 91L61 111M104 91L99 111" stroke="#547b91" stroke-width="7" stroke-linecap="round"/><path d="M69 112H91V127H69Z" fill="#9fc1cd" stroke="#547b91" stroke-width="2"/><circle cx="63" cy="106" r="2" fill="#f4db93"/><circle cx="97" cy="106" r="2" fill="#f4db93"/></g>',
  raincoat: '<g class="moss-clothing-art"><path d="M42 91Q58 81 67 86L80 96L94 86Q106 81 119 92L115 137Q80 145 45 137Z" fill="#efc86e" stroke="#c79b42" stroke-width="2"/><path d="M68 89L80 100L92 89" fill="#fff1bc" stroke="#c79b42" stroke-width="2"/><path d="M80 101V135" stroke="#c79b42" stroke-width="2"/><circle cx="80" cy="110" r="2" fill="#fff6d8"/><circle cx="80" cy="121" r="2" fill="#fff6d8"/></g>',
  "wizard-robe": '<g class="moss-clothing-art"><path d="M41 91Q58 80 67 85L80 96L94 85Q108 80 120 92L115 140Q80 149 45 140Z" fill="#8073aa" stroke="#5d507f" stroke-width="2"/><path d="M68 88L80 101L92 88" fill="#e8d5f1" stroke="#5d507f" stroke-width="2"/><path d="M80 103V139" stroke="#d5c1e6" stroke-width="2"/><path d="M96 111L99 115L104 116L100 120L101 125L96 122L92 125L93 120L89 116L94 115Z" fill="#f1d87e"/></g>',
  pajamas: '<g class="moss-clothing-art"><path d="M42 92Q57 81 67 86L80 95L94 86Q108 81 119 92L115 138Q80 145 45 138Z" fill="#9ab2cf" stroke="#7089a9" stroke-width="2"/><path d="M68 89Q80 98 92 89" fill="none" stroke="#e9f2ff" stroke-width="4"/><circle cx="97" cy="111" r="5" fill="#f6e4a8"/><path d="M98 103A7 7 0 1 0 103 115A6 6 0 0 1 98 103Z" fill="#9ab2cf"/></g>',
  "seasonal-outfit": '<g class="moss-clothing-art"><path d="M40 92Q56 81 67 86L80 96L94 86Q109 81 121 92L115 139Q80 146 45 139Z" fill="#c78362" stroke="#986044" stroke-width="2"/><path d="M68 89Q80 98 92 89" fill="none" stroke="#e7c994" stroke-width="4"/><path d="M80 103L84 111L93 112L86 118L88 127L80 122L72 127L74 118L67 112L76 111Z" fill="#e3c179"/></g>',
  "tiny-backpack": '<g class="moss-accessory-art"><path d="M111 99Q123 95 129 104L127 128Q120 134 111 128Z" fill="#c78968" stroke="#93634f" stroke-width="2"/><path d="M114 105Q120 101 126 105V114H114Z" fill="#e0b18a" stroke="#93634f" stroke-width="1.5"/><path d="M110 105Q105 112 110 120" fill="none" stroke="#93634f" stroke-width="2"/></g>',
  "bow-tie": '<g class="moss-accessory-art"><path d="M68 111L55 103L55 120L68 116ZM92 111L105 103L105 120L92 116Z" fill="#db7797" stroke="#a94f70" stroke-width="2"/><circle cx="80" cy="112" r="5" fill="#f3c878" stroke="#a94f70" stroke-width="1.5"/></g>',
  "leaf-scarf": '<g class="moss-accessory-art"><path d="M48 91Q80 102 112 91L109 101Q80 111 51 101Z" fill="#7fa57d" stroke="#5f805f" stroke-width="2"/><path d="M99 100L105 124L94 122L92 102Z" fill="#91b48d" stroke="#5f805f" stroke-width="2"/></g>',
  "butterfly-wings": '<g class="moss-accessory-art"><path d="M38 88Q4 54 13 102Q19 122 42 116Q22 139 49 137Q62 129 61 108ZM122 88Q156 54 147 102Q141 122 118 116Q138 139 111 137Q98 129 99 108Z" fill="#c9b8e4" fill-opacity=".72" stroke="#9c87bd" stroke-width="2"/><path d="M24 94Q35 101 43 112M136 94Q125 101 117 112" fill="none" stroke="#fff" stroke-width="2"/></g>',
  "flower-necklace": '<g class="moss-accessory-art"><path d="M53 119Q80 145 107 119" fill="none" stroke="#c38c5b" stroke-width="2"/><g fill="#f4c7d5" stroke="#fff" stroke-width="1"><circle cx="58" cy="124" r="4"/><circle cx="69" cy="132" r="4"/><circle cx="80" cy="135" r="4"/><circle cx="91" cy="132" r="4"/><circle cx="102" cy="124" r="4"/></g><circle cx="80" cy="135" r="1.5" fill="#efc66c"/></g>',
  "small-glasses": '<g class="moss-accessory-art"><circle cx="59" cy="62" r="13" fill="none" stroke="#8e6e5b" stroke-width="3"/><circle cx="101" cy="62" r="13" fill="none" stroke="#8e6e5b" stroke-width="3"/><path d="M72 61Q80 56 88 61M46 59L39 56M114 59L121 56" fill="none" stroke="#8e6e5b" stroke-width="3" stroke-linecap="round"/></g>',
  "moon-pin": '<g class="moss-accessory-art"><path d="M108 101A9 9 0 1 0 119 114A8 8 0 0 1 108 101Z" fill="#f3d783" stroke="#c8a651" stroke-width="1.5"/></g>',
  "rain-boots": '<g class="moss-shoes-art"><path d="M50 131L72 131V149Q71 159 48 158Q42 154 47 147Z" fill="#edc95f" stroke="#bd9b42" stroke-width="2"/><path d="M88 131L110 131L113 147Q119 155 112 158Q89 160 88 152Z" fill="#edc95f" stroke="#bd9b42" stroke-width="2"/><path d="M48 148H71M91 148H114" stroke="#fff1bd" stroke-width="3"/></g>',
  sneakers: '<g class="moss-shoes-art"><path d="M47 139Q59 142 70 137L77 149Q74 158 48 155Q41 151 47 139ZM83 149L91 137Q103 142 114 139L118 151Q115 158 89 155Z" fill="#f3f0e9" stroke="#8ea3ad" stroke-width="2"/><path d="M48 150H73M89 150H115" stroke="#dc7d99" stroke-width="3"/></g>',
  "flower-sandals": '<g class="moss-shoes-art"><path d="M48 151Q60 147 73 152M87 152Q100 147 113 151" fill="none" stroke="#bd8f65" stroke-width="5" stroke-linecap="round"/><path d="M58 146L63 150M101 146L96 150" stroke="#e691ae" stroke-width="4" stroke-linecap="round"/><circle cx="63" cy="144" r="3" fill="#f3cc71"/><circle cx="96" cy="144" r="3" fill="#f3cc71"/></g>',
  "petal-drift": '<g class="moss-effect-art effect-petal-drift" fill="#e99bb5"><path d="M22 62Q15 53 24 52Q31 54 27 62Q21 69 22 62Z"/><path d="M137 79Q130 70 139 69Q146 71 142 79Q136 86 137 79Z"/><path d="M29 123Q22 114 31 113Q38 115 34 123Q28 130 29 123Z"/></g>',
  "soft-sparkles": '<g class="moss-effect-art effect-soft-sparkles" fill="#f1cd77"><path d="M25 78L28 85L35 88L28 91L25 98L22 91L15 88L22 85Z"/><path d="M135 51L138 57L144 60L138 63L135 69L132 63L126 60L132 57Z"/><circle cx="137" cy="119" r="3"/></g>',
  "firefly-glow": '<g class="moss-effect-art effect-firefly-glow"><circle cx="23" cy="88" r="3"/><circle cx="139" cy="102" r="3"/><circle cx="126" cy="45" r="2.5"/><circle cx="34" cy="48" r="2"/></g>',
};

function createMossSvg(pose = companion.pose, look = companion.look, equipped = companion.equipped) {
  const artFor = (category) => MOSS_WARDROBE_ART[equipped[category]] || "";
  const template = document.createElement("template");
  template.innerHTML = `
    <svg class="moss-svg companion-svg" viewBox="0 0 160 180" data-pose="${pose}" data-look="${look}" aria-hidden="true">
      <ellipse class="companion-shadow moss-shadow" cx="80" cy="166" rx="43" ry="7"></ellipse>
      <path class="moss-limb moss-arm-left" d="M48 104Q24 103 22 125Q23 132 30 126L54 119"></path>
      <path class="moss-limb moss-arm-right" d="M112 104Q136 103 138 125Q137 132 130 126L106 119"></path>
      <path class="moss-limb moss-leg-left" d="M57 131Q48 139 49 150Q60 158 74 151L76 137Z"></path>
      <path class="moss-limb moss-leg-right" d="M103 131Q112 139 111 150Q100 158 86 151L84 137Z"></path>
      <path class="companion-body moss-body" d="M32 79Q32 47 59 43Q80 36 101 43Q128 47 128 79V108Q128 137 80 140Q32 137 32 108Z"></path>
      ${artFor("clothing")}
      <g class="moss-face">
        <ellipse class="moss-eye-white" cx="58" cy="62" rx="17" ry="19"></ellipse>
        <ellipse class="moss-eye-white" cx="102" cy="62" rx="17" ry="19"></ellipse>
        <ellipse class="companion-eye moss-pupil" cx="61" cy="64" rx="5" ry="7"></ellipse>
        <ellipse class="companion-eye moss-pupil" cx="99" cy="64" rx="5" ry="7"></ellipse>
        <ellipse class="companion-cheek moss-cheek" cx="45" cy="91" rx="7" ry="4"></ellipse>
        <ellipse class="companion-cheek moss-cheek" cx="115" cy="91" rx="7" ry="4"></ellipse>
        <path class="companion-mouth moss-mouth" d="M69 91Q80 101 91 91"></path>
        <path class="moss-mouth-happy" d="M67 89Q80 108 93 89"></path>
        <path class="moss-mouth-rest" d="M71 95H89"></path>
        <path class="moss-eye-rest" d="M48 63Q58 72 68 63M92 63Q102 72 112 63"></path>
      </g>
      ${artFor("accessories")}
      ${artFor("hats")}
      ${artFor("shoes")}
      ${artFor("effects")}
    </svg>`;
  return template.content.firstElementChild;
}

function renderMoss() {
  const smallSvg = createMossSvg();
  const currentSvg = companionCharacter.querySelector("svg");
  if (currentSvg) currentSvg.replaceWith(smallSvg);
  else companionCharacter.prepend(smallSvg);
  companionDock.dataset.look = companion.look;
  companionDock.dataset.accessory = companion.equipped.accessories || "";
  companionDock.hidden = companion.hidden;
  companionRestore.hidden = !companion.hidden;
  applyDockPosition();
  companionNameLabel.textContent = companion.name;
  companionCharacter.setAttribute("aria-label", `${companion.name}, your garden companion. Click for a message.`);
  mossPreview.dataset.look = companion.look;
  mossPreview.replaceChildren(createMossSvg(companion.pose, companion.look, companion.equipped));
  mossPreviewName.textContent = companion.name;
  mossPreviewMood.textContent = {
    calm: "Ready for a little adventure.",
    happy: "Feeling bright and glad to be here.",
    cozy: "Settled in for a softer moment.",
  }[companion.pose];
  mossNameInput.value = companion.name;
  mossLookSelect.value = companion.look;
  document.querySelectorAll("[data-moss-pose]").forEach((button) => {
    const active = button.dataset.mossPose === companion.pose;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  renderEquippedSummary();
}

function applyDockPosition() {
  const position = companion.position;
  if (!position || !Number.isFinite(position.left) || !Number.isFinite(position.top)) {
    companionDock.style.removeProperty("left");
    companionDock.style.removeProperty("top");
    companionDock.style.removeProperty("right");
    companionDock.style.removeProperty("bottom");
    return;
  }
  const bounds = companionDock.getBoundingClientRect();
  const left = Math.max(8, Math.min(window.innerWidth - bounds.width - 8, position.left));
  const top = Math.max(8, Math.min(window.innerHeight - bounds.height - 8, position.top));
  companionDock.style.left = `${left}px`;
  companionDock.style.top = `${top}px`;
  companionDock.style.right = "auto";
  companionDock.style.bottom = "auto";
  companion.position = { left, top };
}

function renderEquippedSummary() {
  mossEquippedSummary.replaceChildren();
  for (const category of WARDROBE_CATEGORIES) {
    const item = COMPANION_WARDROBE_CATALOG.find((entry) => entry.id === companion.equipped[category]);
    const row = document.createElement("li");
    const label = document.createElement("span");
    label.textContent = `${WARDROBE_CATEGORY_LABELS[category]}: ${item ? item.name : "None"}`;
    row.append(label);
    if (item) {
      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "Remove";
      remove.setAttribute("aria-label", `Remove ${item.name}`);
      remove.addEventListener("click", () => equipItem(category, null));
      row.append(remove);
    }
    mossEquippedSummary.append(row);
  }
}

function getWardrobeSnapshot() {
  return window.BloomListForest.getWardrobeSnapshot();
}

function renderWardrobe() {
  const snapshot = getWardrobeSnapshot();
  const owned = new Set(snapshot.ownedWardrobeItems);
  mossFruitBalance.textContent = String(snapshot.fruitBalance);
  mossWardrobeItems.replaceChildren();
  document.querySelectorAll("[data-wardrobe-category]").forEach((button) => {
    const active = button.dataset.wardrobeCategory === wardrobeCategory;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  });

  for (const item of COMPANION_WARDROBE_CATALOG.filter((entry) => entry.category === wardrobeCategory)) {
    const isOwned = owned.has(item.id);
    const isEquipped = companion.equipped[item.category] === item.id;
    const card = document.createElement("article");
    card.className = `moss-item-card${isOwned ? " is-owned" : " is-locked"}${isEquipped ? " is-equipped" : ""}`;
    const preview = document.createElement("div");
    preview.className = `moss-item-preview item-preview-${item.category}`;
    preview.append(window.BloomIcons.create(window.BloomIcons.forSymbol(item.symbol), "pixel-icon wardrobe-pixel-icon"));
    preview.setAttribute("aria-hidden", "true");
    const title = document.createElement("h3");
    title.textContent = item.name;
    const description = document.createElement("p");
    description.className = "moss-item-description";
    description.textContent = item.description;
    const footer = document.createElement("div");
    footer.className = "moss-item-footer";
    const price = document.createElement("span");
    price.className = "moss-item-price";
    price.textContent = isOwned ? "Unlocked" : `${item.price} ${item.price === 1 ? "fruit" : "fruits"}`;
    const action = document.createElement("button");
    action.type = "button";
    action.className = "moss-item-action";
    if (!isOwned) {
      action.textContent = "Unlock";
      action.disabled = snapshot.fruitBalance < item.price;
      action.addEventListener("click", () => unlockWardrobeItem(item));
    } else {
      action.textContent = isEquipped ? "Equipped" : "Equip";
      action.disabled = isEquipped;
      action.addEventListener("click", () => equipItem(item.category, item.id));
    }
    footer.append(price, action);
    card.append(preview, title, description, footer);
    mossWardrobeItems.append(card);
  }
}

function unlockWardrobeItem(item) {
  const result = window.BloomListForest.purchaseWardrobeItem(item.id);
  if (!result.ok) {
    mossWardrobeStatus.textContent = result.reason === "insufficient"
      ? `You need ${item.price} fruits for ${item.name}. Your unlocked items stay yours.`
      : result.reason === "storage"
        ? "That item couldn’t be saved. Check your browser storage settings and try again."
        : "That item is already in your wardrobe.";
    return;
  }
  mossWardrobeStatus.textContent = `${item.name} unlocked. Equip it whenever you like.`;
  renderWardrobe();
}

function equipItem(category, itemId) {
  if (!WARDROBE_CATEGORIES.includes(category)) return false;
  if (itemId !== null) {
    const item = COMPANION_WARDROBE_CATALOG.find((entry) =>
      entry.id === itemId && entry.category === category);
    if (!item || !getWardrobeSnapshot().ownedWardrobeItems.includes(itemId)) return false;
  }
  const previous = companion;
  companion = {
    ...companion,
    equipped: { ...companion.equipped, [category]: itemId },
  };
  if (!saveCompanion()) {
    companion = previous;
    setCompanionMessage("I couldn’t save Moss’s outfit. Check your browser storage settings and try again.", "curious");
    mossWardrobeStatus.textContent = "Moss’s outfit couldn’t be saved. Check your browser storage settings.";
    return false;
  }
  renderMoss();
  renderWardrobe();
  const itemName = COMPANION_WARDROBE_CATALOG.find((entry) => entry.id === itemId)?.name;
  mossWardrobeStatus.textContent = itemName ? `${itemName} is ready for Moss.` : "Moss’s item was removed.";
  return true;
}

function applyCompanionSettings() {
  companionDock.dataset.look = companion.look;
  companionNameInput.value = companion.name;
  companionNameLabel.textContent = companion.name;
  companionLookSelect.value = companion.look;
  companionCharacter.setAttribute("aria-label", `${companion.name}, your garden companion. Click for a message.`);
  renderMoss();
}

function getEarnedAchievements() {
  return COMPANION_ACHIEVEMENTS.filter((achievement) =>
    achievement.type === "tasks"
      ? companion.completedTaskIds.length >= achievement.threshold
      : companion.treesGrown >= achievement.threshold
  );
}

function renderCompanionAchievements() {
  const earned = getEarnedAchievements();
  companionAchievementCount.textContent = `${earned.length} of ${COMPANION_ACHIEVEMENTS.length}`;
  companionAchievementEmpty.hidden = earned.length > 0;
  companionAchievementList.replaceChildren();

  for (const achievement of earned) {
    const item = document.createElement("li");
    item.className = "companion-achievement";
    const symbol = document.createElement("span");
    symbol.className = "companion-achievement-symbol";
    symbol.setAttribute("aria-hidden", "true");
    symbol.append(window.BloomIcons.create(window.BloomIcons.forSymbol(achievement.symbol)));
    const copy = document.createElement("div");
    copy.className = "companion-achievement-copy";
    const title = document.createElement("strong");
    title.textContent = achievement.title;
    const description = document.createElement("p");
    description.textContent = achievement.description;
    copy.append(title, description);
    item.append(symbol, copy);
    companionAchievementList.append(item);
  }
}

function recordTaskCompletion(taskId) {
  if (companion.completedTaskIds.includes(taskId)) return { saved: true, achievements: [] };
  const previous = companion;
  const previousAchievementIds = new Set(getEarnedAchievements().map((achievement) => achievement.id));
  companion = { ...companion, completedTaskIds: [...companion.completedTaskIds, taskId] };
  const achievements = getEarnedAchievements().filter(
    (achievement) => !previousAchievementIds.has(achievement.id)
  );
  if (!saveCompanion()) {
    companion = previous;
    return { saved: false, achievements: [] };
  }
  renderCompanionAchievements();
  return { saved: true, achievements };
}

function seedCompletedTasks(event) {
  const completedTasks = Array.isArray(event.detail?.completedTasks) ? event.detail.completedTasks : [];
  const taskIds = new Set(companion.completedTaskIds);
  for (const task of completedTasks) {
    if (typeof task?.taskId === "string") taskIds.add(task.taskId);
  }
  if (taskIds.size === companion.completedTaskIds.length) return;

  const previous = companion;
  companion = { ...companion, completedTaskIds: [...taskIds] };
  if (!saveCompanion()) {
    companion = previous;
    setCompanionMessage("I couldn’t save our milestone progress. Check your browser storage settings and try again.", "curious");
    return;
  }
  renderCompanionAchievements();
}

function recordTreeCount(treeCount) {
  if (treeCount <= companion.treesGrown) return { saved: true, achievements: [] };
  const previous = companion;
  const previousAchievementIds = new Set(getEarnedAchievements().map((achievement) => achievement.id));
  companion = { ...companion, treesGrown: treeCount };
  const achievements = getEarnedAchievements().filter(
    (achievement) => !previousAchievementIds.has(achievement.id)
  );
  if (!saveCompanion()) {
    companion = previous;
    return { saved: false, achievements: [] };
  }
  renderCompanionAchievements();
  return { saved: true, achievements };
}

function setCompanionMessage(message, mood = "calm", react = false) {
  companionMessage.textContent = message;
  companionBubble.hidden = false;
  companionDock.dataset.mood = mood;
  companionCharacter.classList.toggle("is-reacting", react);
  clearTimeout(reactionTimeout);
  if (react) {
    reactionTimeout = setTimeout(() => {
      companionCharacter.classList.remove("is-reacting");
      if (companionDock.dataset.mood === mood) companionDock.dataset.mood = "calm";
    }, mood === "celebrating" ? 2800 : 2100);
  }
}

function getGreeting() {
  const hour = new Date().getHours();
  const timeGreeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  return `${timeGreeting}, ${companion.name}! I’m glad you’re here. One small step is plenty.`;
}

function handleTaskCompleted(event) {
  if (typeof event.detail?.taskId !== "string") return;
  const result = recordTaskCompletion(event.detail.taskId);
  if (!result.saved) {
    setCompanionMessage("I couldn’t save our milestone progress. Check your browser storage settings and try again.", "curious");
    return;
  }
  if (result.achievements.length > 0) {
    setCompanionMessage(
      `A little milestone: ${result.achievements[0].title}! ${result.achievements[0].description}`,
      "celebrating",
      true,
    );
    return;
  }
  const messages = [
    "A little win for your garden. Nice work showing up!",
    "You did a thing, and that counts. Take a gentle breath.",
    "Look at that progress! Your garden is cheering you on.",
  ];
  const message = messages[taskMessageIndex % messages.length];
  taskMessageIndex += 1;
  setCompanionMessage(message, "happy", true);
}

function handleForestReady(event) {
  const treeCount = event.detail?.treeCount;
  if (!Number.isInteger(treeCount) || treeCount < 0) return;
  const result = recordTreeCount(treeCount);
  if (!result.saved) {
    setCompanionMessage("Your forest is safe, but I couldn’t save its milestones. Check your browser storage settings.", "curious");
  }
}

function handleForestMilestone(event) {
  const tasksPerTree = Number.isInteger(event.detail?.tasksPerTree) ? event.detail.tasksPerTree : 5;
  const treeCount = Number.isInteger(event.detail?.treeCount)
    ? event.detail.treeCount
    : companion.treesGrown + 1;
  const result = recordTreeCount(treeCount);
  if (!result.saved) {
    setCompanionMessage("Your new tree is safe, but I couldn’t save its milestone. Check your browser storage settings.", "curious", true);
    return;
  }
  const achievementMessage = result.achievements[0]
    ? ` You earned “${result.achievements[0].title}.”`
    : "";
  setCompanionMessage(
    `${tasksPerTree} small steps grew a new tree! Its fruit is ready whenever you are.${achievementMessage}`,
    "celebrating",
    true,
  );
}

companionCharacter.addEventListener("click", () => {
  if (wasDragged) {
    wasDragged = false;
    return;
  }
  if (companionBubble.hidden) {
    setCompanionMessage(getGreeting(), "curious");
  } else {
    setCompanionMessage("You can choose one small next step, or pause for a moment. Both count.", "happy");
  }
});

let drag = null;
let wasDragged = false;
companionCharacter.addEventListener("pointerdown", (event) => {
  if (event.button !== 0) return;
  const rect = companionDock.getBoundingClientRect();
  drag = {
    pointerId: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    left: rect.left,
    top: rect.top,
    moved: false,
  };
  companionCharacter.setPointerCapture(event.pointerId);
});

companionCharacter.addEventListener("pointermove", (event) => {
  if (!drag || drag.pointerId !== event.pointerId) return;
  const deltaX = event.clientX - drag.startX;
  const deltaY = event.clientY - drag.startY;
  if (!drag.moved && Math.hypot(deltaX, deltaY) < 6) return;
  drag.moved = true;
  wasDragged = true;
  companionDock.classList.add("is-dragging");
  const width = companionDock.getBoundingClientRect().width;
  const height = companionDock.getBoundingClientRect().height;
  const left = Math.max(8, Math.min(window.innerWidth - width - 8, drag.left + deltaX));
  const top = Math.max(8, Math.min(window.innerHeight - height - 8, drag.top + deltaY));
  companion.position = { left, top };
  companionDock.style.left = `${left}px`;
  companionDock.style.top = `${top}px`;
  companionDock.style.right = "auto";
  companionDock.style.bottom = "auto";
});

function finishCompanionDrag(event) {
  if (!drag || drag.pointerId !== event.pointerId) return;
  const moved = drag.moved;
  drag = null;
  companionDock.classList.remove("is-dragging");
  if (moved && !saveCompanion()) {
    setCompanionMessage("I couldn’t save my new spot. I’ll stay here for this visit.", "curious");
  }
}

companionCharacter.addEventListener("pointerup", finishCompanionDrag);
companionCharacter.addEventListener("pointercancel", finishCompanionDrag);
window.addEventListener("resize", applyDockPosition);

companionRestore.addEventListener("click", () => {
  companion = { ...companion, hidden: false };
  if (!saveCompanion()) {
    companion.hidden = true;
    setCompanionMessage("I couldn’t bring Moss back just now. Please try again.", "curious");
    return;
  }
  renderMoss();
});

document.querySelectorAll("[data-companion-action]").forEach((button) => {
  button.addEventListener("click", () => {
    const action = button.dataset.companionAction;
    if (action === "hide") {
      companion = { ...companion, hidden: true };
      if (!saveCompanion()) {
        companion.hidden = false;
        setCompanionMessage("I couldn’t hide just now. Please try again.", "curious");
        return;
      }
      renderMoss();
      return;
    }
    if (action === "open") {
      window.focus();
      setCompanionMessage("I’m right here in your BloomList window.", "happy");
      return;
    }
    const route = action === "tasks" ? "my-tasks"
      : action === "focus" ? "focus-room"
        : action === "goals" ? "yearly-goals"
          : action === "reminders" ? "today"
            : action === "settings" ? "my-companion"
              : null;
    if (!route) return;
    window.location.hash = route;
    window.setTimeout(() => {
      if (action === "focus") {
        document.querySelector("#focus-start")?.focus();
      } else if (action === "reminders") {
        document.querySelector("#today-reminders-title")?.scrollIntoView({
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
          block: "center",
        });
      } else if (action === "tasks") {
        document.querySelector("#task-title")?.focus();
      }
    }, 60);
    setCompanionMessage(action === "focus" ? "Your focus room is ready. Start when you feel settled." : "I’ll meet you there.", "happy");
  });
});

document.querySelector("#companion-close").addEventListener("click", () => {
  companionBubble.hidden = true;
});

companionSettingsForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = companionNameInput.value.trim();
  if (!name) {
    companionNameInput.setCustomValidity("Choose a name for your garden friend.");
    companionNameInput.reportValidity();
    return;
  }
  companionNameInput.setCustomValidity("");

  const previousSettings = companion;
  companion = { ...companion, name: name.slice(0, 16), look: companionLookSelect.value };
  if (!saveCompanion()) {
    companion = previousSettings;
    applyCompanionSettings();
    setCompanionMessage("I couldn’t save those changes. Check your browser storage settings and try again.", "curious");
    return;
  }
  applyCompanionSettings();
  setCompanionMessage(`That feels just right. Thanks for making me your own, ${companion.name}!`, "happy", true);
});

function saveMossPageSettings() {
  const name = mossNameInput.value.trim();
  if (!name) {
    mossNameInput.setCustomValidity("Choose a name for your garden friend.");
    mossNameInput.reportValidity();
    return;
  }
  mossNameInput.setCustomValidity("");
  const previous = companion;
  companion = { ...companion, name: name.slice(0, 16), look: mossLookSelect.value };
  if (!saveCompanion()) {
    companion = previous;
    renderMoss();
    mossWardrobeStatus.textContent = "Those changes couldn’t be saved. Check your browser storage settings.";
    return;
  }
  applyCompanionSettings();
  mossWardrobeStatus.textContent = "Moss’s details have been saved.";
  setCompanionMessage(`That feels just right. Thanks for making me your own, ${companion.name}!`, "happy", true);
}

mossSaveButton.addEventListener("click", saveMossPageSettings);

document.querySelectorAll("[data-moss-pose]").forEach((button) => {
  button.addEventListener("click", () => {
    const pose = button.dataset.mossPose;
    if (!["calm", "happy", "cozy"].includes(pose)) return;
    const previousPose = companion.pose;
    companion = { ...companion, pose };
    if (!saveCompanion()) {
      companion = { ...companion, pose: previousPose };
      setCompanionMessage("I couldn’t save that pose preview. Check your browser storage settings.", "curious");
      return;
    }
    renderMoss();
  });
});

document.querySelectorAll("[data-wardrobe-category]").forEach((button) => {
  button.addEventListener("click", () => {
    wardrobeCategory = button.dataset.wardrobeCategory;
    renderWardrobe();
  });
});

document.addEventListener("notify:task-completed", handleTaskCompleted);
function celebrateGoalMilestone(event) {
  const title = event.detail?.title || event.detail?.goalTitle || "A little milestone";
  setCompanionMessage(`${title} is a lovely step forward. I’m proud of you!`, "celebrating", true);
}

document.addEventListener("notify:goal-milestone-completed", celebrateGoalMilestone);
document.addEventListener("notify:goal-completed", celebrateGoalMilestone);
document.addEventListener("notify:focus-mode-started", (event) => {
  const taskTitle = event.detail?.task?.title;
  const mins = Math.round((Number(event.detail?.durationMs) || 25 * 60_000) / 60_000);
  setCompanionMessage(
    taskTitle
      ? `We’ve got ${mins} calm minutes for “${taskTitle}”. I’m right here with you!`
      : `Starting ${mins} calm minutes together. One gentle step at a time!`,
    "happy",
    true,
  );
});
document.addEventListener("notify:focus-session-completed", (event) => {
  const taskTitle = event.detail?.task?.title;
  setCompanionMessage(
    taskTitle
      ? `You showed up for “${taskTitle}”! Take a well-earned little break.`
      : "Focus session complete! I’m proud of you for showing up today.",
    "celebrating",
    true,
  );
});
document.addEventListener("notify:focus-break-started", (event) => {
  const mins = Math.round((Number(event.detail?.durationMs) || 5 * 60_000) / 60_000);
  setCompanionMessage(
    `Enjoy your ${mins} minute gentle break! Stretch, breathe, and let your mind rest.`,
    "calm",
    true,
  );
});
document.addEventListener("notify:focus-returned-from-break", (event) => {
  const taskTitle = event.detail?.task?.title;
  setCompanionMessage(
    taskTitle
      ? `Welcome back! Let’s gently pick “${taskTitle}” back up together.`
      : "Welcome back from your break! So glad to focus together again.",
    "celebrating",
    true,
  );
});
document.addEventListener("notify:focus-distraction-detected", () => {
  setCompanionMessage(
    "No worries—it happens to everyone! Ready to drift gently back to your focus clock?",
    "curious",
    true,
  );
});
document.addEventListener("notify:tasks-ready", seedCompletedTasks);
document.addEventListener("notify:forest-ready", handleForestReady);
document.addEventListener("notify:forest-milestone", handleForestMilestone);
document.addEventListener("notify:forest-ready", renderWardrobe);
document.addEventListener("notify:fruit-collected", renderWardrobe);
document.addEventListener("notify:wardrobe-ready", renderWardrobe);

window.BloomListCompanion = Object.freeze({
  equipItem,
  refreshAppearance: renderMoss,
});

applyCompanionSettings();
renderCompanionAchievements();
renderWardrobe();
setCompanionMessage(getGreeting(), "happy");
})();
