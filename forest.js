const FOREST_STORAGE_KEY = "notify.forest.v1";
const TASKS_READY_EVENT = "notify:tasks-ready";
const FOREST_READY_EVENT = "notify:forest-ready";
const TASK_COMPLETED_EVENT = "notify:task-completed";
const FOREST_MILESTONE_EVENT = "notify:forest-milestone";
const TASKS_PER_TREE = 5;
const DEFAULT_THEME = "pink";

const FOREST_THEMES = [
  { id: "pink", name: "Original Pink", price: 0, description: "Your familiar pink garden.", colors: ["#ffe9f0", "#f6dce7"] },
  { id: "cherry-blossom", name: "Cherry Blossom Garden", price: 2, description: "Soft blossoms and spring skies.", colors: ["#ffe5ee", "#f0c2d2"] },
  { id: "tropical-beach", name: "Tropical Beach", price: 1, description: "Warm sand and clear-water calm.", colors: ["#c9f0e9", "#f3dfb9"] },
  { id: "starry-night", name: "Starry Night", price: 2, description: "A quiet sky sprinkled with stars.", colors: ["#d9daf4", "#b8b8dc"] },
  { id: "enchanted-forest", name: "Enchanted Forest", price: 3, description: "A leafy green place to focus.", colors: ["#d8ead8", "#a9c7ae"] },
  { id: "winter-wonderland", name: "Winter Wonderland", price: 3, description: "Cool snowy blues and a little sparkle.", colors: ["#e6f4fb", "#c5e0ef"] },
  { id: "sunset-valley", name: "Sunset Valley", price: 1, description: "A warm, slow-evening glow.", colors: ["#ffe2ca", "#edb5ad"] },
];

const FOREST_MARKET = {
  decorations: [
    { id: "lantern", name: "Firefly lantern", description: "A warm little glow for your garden.", price: 2, symbol: "✧" },
    { id: "lily-pond", name: "Lily pond", description: "A quiet water corner with a soft bloom.", price: 3, symbol: "❀" },
    { id: "stepping-stones", name: "Stepping stones", description: "A small path through your growing space.", price: 2, symbol: "◌" },
  ],
  species: [
    { id: "cherry", name: "Cherry blossom", description: "Soft pink blossoms for your trees.", price: 3, symbol: "✿" },
    { id: "willow", name: "Silver willow", description: "A calm, silvery-green canopy.", price: 3, symbol: "♧" },
    { id: "autumn", name: "Autumn maple", description: "A warm canopy for a golden season.", price: 4, symbol: "❋" },
  ],
  accessories: [
    { id: "flower-crown", name: "Flower crown", description: "A little blossom for your garden friend.", price: 2, symbol: "✿" },
    { id: "moon-pin", name: "Moon pin", description: "A tiny night-sky keepsake.", price: 2, symbol: "☾" },
    { id: "leaf-scarf", name: "Leaf scarf", description: "A cozy green accessory.", price: 3, symbol: "❧" },
  ],
};

const COMPANION_WARDROBE_CATALOG = [
  { id: "flower-crown", category: "hats", name: "Flower crown", description: "A few garden blooms for Moss’s head.", price: 2, symbol: "✿" },
  { id: "mushroom-hat", category: "hats", name: "Mushroom hat", description: "A tiny woodland cap with little spots.", price: 3, symbol: "◉" },
  { id: "witch-hat", category: "hats", name: "Witch hat", description: "A soft purple hat for gentle magic.", price: 4, symbol: "♠" },
  { id: "strawberry-hat", category: "hats", name: "Strawberry hat", description: "A berry-red cap with leafy details.", price: 3, symbol: "♥" },
  { id: "bunny-ears", category: "hats", name: "Bunny ears", description: "Two soft ears for a cozy day.", price: 3, symbol: "⌃" },
  { id: "wizard-hat", category: "hats", name: "Wizard hat", description: "A starry blue hat for curious minds.", price: 5, symbol: "✦" },
  { id: "pink-sweater", category: "clothing", name: "Pink sweater", description: "A warm knit for cool garden mornings.", price: 2, symbol: "♡" },
  { id: "garden-overalls", category: "clothing", name: "Garden overalls", description: "Ready for tending tiny sprouts.", price: 3, symbol: "♧" },
  { id: "raincoat", category: "clothing", name: "Raincoat", description: "A sunny coat for drizzly days.", price: 3, symbol: "☂" },
  { id: "wizard-robe", category: "clothing", name: "Wizard robe", description: "A little robe stitched with starlight.", price: 5, symbol: "✧" },
  { id: "pajamas", category: "clothing", name: "Pajamas", description: "Soft pajamas for slower evenings.", price: 2, symbol: "☾" },
  { id: "seasonal-outfit", category: "clothing", name: "Seasonal outfit", description: "A cozy outfit in warm autumn colors.", price: 4, symbol: "❋" },
  { id: "tiny-backpack", category: "accessories", name: "Tiny backpack", description: "A little pack for garden discoveries.", price: 2, symbol: "▣" },
  { id: "bow-tie", category: "accessories", name: "Bow tie", description: "A neat little bow for special moments.", price: 2, symbol: "⋈" },
  { id: "leaf-scarf", category: "accessories", name: "Scarf", description: "A leafy scarf for chilly days.", price: 3, symbol: "❧" },
  { id: "butterfly-wings", category: "accessories", name: "Butterfly wings", description: "Light wings for a gentle flutter.", price: 4, symbol: "♧" },
  { id: "flower-necklace", category: "accessories", name: "Flower necklace", description: "A tiny necklace of garden petals.", price: 2, symbol: "❀" },
  { id: "small-glasses", category: "accessories", name: "Small glasses", description: "Round frames for thoughtful plans.", price: 3, symbol: "◎" },
  { id: "moon-pin", category: "accessories", name: "Moon pin", description: "A little moon to keep close.", price: 2, symbol: "☾" },
  { id: "rain-boots", category: "shoes", name: "Rain boots", description: "Little boots for puddle walks.", price: 3, symbol: "◡" },
  { id: "sneakers", category: "shoes", name: "Sneakers", description: "Soft, comfy shoes for a wander.", price: 2, symbol: "⌒" },
  { id: "flower-sandals", category: "shoes", name: "Flower sandals", description: "Light sandals with tiny blossoms.", price: 2, symbol: "✿" },
  { id: "petal-drift", category: "effects", name: "Petal drift", description: "A few slow petals float around Moss.", price: 3, symbol: "❀" },
  { id: "soft-sparkles", category: "effects", name: "Soft sparkles", description: "A quiet shimmer that stays gentle.", price: 2, symbol: "✧" },
  { id: "firefly-glow", category: "effects", name: "Firefly glow", description: "A few warm lights nearby.", price: 4, symbol: "✦" },
];

let shopCategory = "backgrounds";
const forestFruitBalance = document.querySelector("#forest-fruit-balance");
const shopFruitBalance = document.querySelector("#forest-shop-fruit-balance");
const currentTree = document.querySelector("#forest-current-tree");
const taskForestTree = document.querySelector("#task-forest-tree");
const taskForestMessage = document.querySelector("#task-forest-message");
const taskForestProgress = document.querySelector("#task-forest-progress");
const taskForestFill = document.querySelector("#task-forest-fill");
const taskForestProgressLabel = document.querySelector("#task-forest-progress-label");
const growthStage = document.querySelector("#forest-growth-stage");
const growthMessage = document.querySelector("#forest-growth-message");
const growthProgress = document.querySelector("#forest-growth-progress");
const growthFill = document.querySelector("#forest-growth-fill");
const growthLabel = document.querySelector("#forest-growth-label");
const treeGrid = document.querySelector("#forest-tree-grid");
const treeCount = document.querySelector("#forest-tree-count");
const forestEmpty = document.querySelector("#forest-empty");
const forestStatus = document.querySelector("#forest-status");
const shopGrid = document.querySelector("#forest-shop-grid");
const animationToggle = document.querySelector("#forest-animations-toggle");
const fruitCounter = document.querySelector("#forest-fruit-counter");
const forestDecorationDisplay = document.querySelector("#forest-decoration-display");

function createForestState() {
  return {
    creditedTaskIds: [],
    currentTreeProgress: 0,
    trees: [],
    fruitBalance: 0,
    fruitsCollectedTotal: 0,
    fruitCollections: [],
    ownedWardrobeItems: [],
    ownedThemes: [DEFAULT_THEME],
    selectedTheme: DEFAULT_THEME,
    ownedDecorations: [],
    selectedDecoration: "",
    ownedTreeSpecies: ["classic"],
    selectedTreeSpecies: "classic",
    ownedAccessories: [],
    selectedAccessory: "",
    animationsEnabled: true,
  };
}

function loadForestState() {
  try {
    const stored = localStorage.getItem(FOREST_STORAGE_KEY);
    if (!stored) return null;
    const saved = JSON.parse(stored);
    if (!saved || typeof saved !== "object") throw new TypeError("Saved forest data must be an object.");

    const validThemeIds = new Set(FOREST_THEMES.map((theme) => theme.id));
    const ownedThemes = Array.isArray(saved.ownedThemes)
      ? [...new Set(saved.ownedThemes.filter((id) => validThemeIds.has(id)))]
      : [DEFAULT_THEME];
    if (!ownedThemes.includes(DEFAULT_THEME)) ownedThemes.unshift(DEFAULT_THEME);
    const selectedTheme = ownedThemes.includes(saved.selectedTheme) ? saved.selectedTheme : DEFAULT_THEME;
    const creditedTaskIds = Array.isArray(saved.creditedTaskIds)
      ? [...new Set(saved.creditedTaskIds.filter((id) => typeof id === "string"))]
      : [];
    const trees = Array.isArray(saved.trees)
      ? saved.trees.filter((tree) => tree && typeof tree.id === "string").map((tree) => ({
        id: tree.id,
        createdAt: typeof tree.createdAt === "string" ? tree.createdAt : null,
        fruitCollected: tree.fruitCollected === true,
        fruitCollectedAt: typeof tree.fruitCollectedAt === "string" ? tree.fruitCollectedAt : null,
      }))
      : [];
    const balance = Number(saved.fruitBalance);
    const validMarketIds = (category) => new Set(FOREST_MARKET[category].map((item) => item.id));
    const ownedDecorations = Array.isArray(saved.ownedDecorations)
      ? [...new Set(saved.ownedDecorations.filter((id) => validMarketIds("decorations").has(id)))]
      : [];
    const ownedTreeSpecies = Array.isArray(saved.ownedTreeSpecies)
      ? [...new Set(saved.ownedTreeSpecies.filter((id) => validMarketIds("species").has(id)))]
      : [];
    ownedTreeSpecies.unshift("classic");
    const ownedAccessories = Array.isArray(saved.ownedAccessories)
      ? [...new Set(saved.ownedAccessories.filter((id) => validMarketIds("accessories").has(id)))]
      : [];
    const validWardrobeIds = new Set(COMPANION_WARDROBE_CATALOG.map((item) => item.id));
    const ownedWardrobeItems = Array.isArray(saved.ownedWardrobeItems)
      ? [...new Set(saved.ownedWardrobeItems.filter((id) => validWardrobeIds.has(id)))]
      : [];
    for (const id of ownedAccessories) {
      if (validWardrobeIds.has(id) && !ownedWardrobeItems.includes(id)) ownedWardrobeItems.push(id);
    }
    for (const item of FOREST_MARKET.accessories) {
      if (ownedWardrobeItems.includes(item.id) && !ownedAccessories.includes(item.id)) ownedAccessories.push(item.id);
    }
    const fruitCollections = Array.isArray(saved.fruitCollections)
      ? saved.fruitCollections.filter((item) =>
        item && typeof item.treeId === "string" && trees.some((tree) => tree.id === item.treeId))
        .map((item) => ({
          treeId: item.treeId,
          collectedAt: typeof item.collectedAt === "string" ? item.collectedAt : null,
        }))
      : [];
    for (const tree of trees) {
      if (tree.fruitCollected && !fruitCollections.some((item) => item.treeId === tree.id)) {
        fruitCollections.push({ treeId: tree.id, collectedAt: tree.fruitCollectedAt });
      }
    }
    const knownFruitCount = Math.max(
      fruitCollections.length,
      trees.filter((tree) => tree.fruitCollected).length + (Number.isInteger(balance) && balance >= 0 ? balance : 0),
    );
    const storedFruitCount = Number(saved.fruitsCollectedTotal);
    const selectedTreeSpecies = ownedTreeSpecies.includes(saved.selectedTreeSpecies) ? saved.selectedTreeSpecies : "classic";
    const selectedDecoration = ownedDecorations.includes(saved.selectedDecoration) ? saved.selectedDecoration : "";
    const selectedAccessory = ownedAccessories.includes(saved.selectedAccessory) ? saved.selectedAccessory : "";

    return {
      creditedTaskIds,
      currentTreeProgress: creditedTaskIds.length % TASKS_PER_TREE,
      trees,
      fruitBalance: Number.isInteger(balance) && balance >= 0 ? balance : 0,
      fruitsCollectedTotal: Number.isInteger(storedFruitCount) && storedFruitCount >= 0
        ? Math.max(storedFruitCount, knownFruitCount)
        : knownFruitCount,
      fruitCollections,
      ownedWardrobeItems,
      ownedThemes,
      selectedTheme,
      ownedDecorations,
      selectedDecoration,
      ownedTreeSpecies,
      selectedTreeSpecies,
      ownedAccessories,
      selectedAccessory,
      animationsEnabled: saved.animationsEnabled !== false,
    };
  } catch (error) {
    console.error("Could not load forest progress.", error);
    return null;
  }
}

const loadedForest = loadForestState();
let forest = loadedForest || createForestState();
let hasSavedForest = loadedForest !== null;
let statusTimeout;
let growthAnimationTimeout;
let blossomAnimationTimeout;
let taskTreeAnimationTimeout;
let taskTreeMatureResetTimeout;

function saveForest() {
  try {
    localStorage.setItem(FOREST_STORAGE_KEY, JSON.stringify(forest));
    hasSavedForest = true;
    return true;
  } catch (error) {
    console.error("Could not save forest progress.", error);
    showForestStatus("Your forest couldn’t be saved. Check your browser storage settings.");
    return false;
  }
}

function showForestStatus(message, celebration = false) {
  forestStatus.textContent = message;
  forestStatus.classList.toggle("is-celebration", celebration);
  clearTimeout(statusTimeout);
  statusTimeout = setTimeout(() => {
    forestStatus.textContent = "";
    forestStatus.classList.remove("is-celebration");
  }, celebration ? 6000 : 4000);
}

function getStage(progress) {
  if (progress >= TASKS_PER_TREE) return "mature";
  if (progress >= Math.ceil(TASKS_PER_TREE * 0.75)) return "flourishing";
  if (progress >= Math.ceil(TASKS_PER_TREE * 0.5)) return "growing";
  if (progress >= Math.ceil(TASKS_PER_TREE * 0.25)) return "sprout";
  return "sapling";
}

function stageLabel(stage) {
  return {
    sapling: "A little sapling",
    sprout: "Taking root",
    growing: "Growing stronger",
    flourishing: "Almost a little tree",
    mature: "A fully grown tree",
  }[stage];
}

function stageMessage(progress) {
  if (progress === 0) return "Ready when you are. One small step is enough.";
  if (progress < 5) return "A little care goes a long way.";
  if (progress < 10) return "Your tree is finding its roots.";
  if (progress < 15) return "Look at it growing, one task at a time.";
  return "Your tree is nearly ready to bloom.";
}

function treeSvg(progress, mature = false) {
  const stage = mature ? "mature" : getStage(progress);
  const scale = mature ? 1 : Math.min(1, 0.3 + progress / TASKS_PER_TREE * 0.7);
  const startScale = Math.max(0.18, scale * 0.5);
  const peakScale = Math.min(1.12, scale * 1.12);
  return `
    <svg class="forest-tree-svg" data-stage="${stage}" style="--crown-scale:${scale};--crown-start-scale:${startScale};--crown-peak-scale:${peakScale}" viewBox="0 0 180 190" role="img" aria-label="${stageLabel(stage)}">
      <ellipse class="tree-ground" cx="90" cy="170" rx="45" ry="7"></ellipse>
      <path class="tree-trunk" d="M89 169 C88 148 93 132 89 112 C87 101 82 92 77 84 M90 132 C101 118 108 108 113 96 M88 145 C75 132 69 121 66 111"></path>
      <g class="tree-crown">
        <g class="tree-crown-sway">
          <circle class="tree-leaf leaf-one" cx="90" cy="60" r="24"></circle>
          <circle class="tree-leaf leaf-two" cx="67" cy="76" r="22"></circle>
          <circle class="tree-leaf leaf-three" cx="111" cy="76" r="23"></circle>
          <circle class="tree-leaf leaf-four" cx="79" cy="91" r="21"></circle>
          <circle class="tree-leaf leaf-five" cx="101" cy="94" r="19"></circle>
          <circle class="tree-leaf leaf-six" cx="90" cy="42" r="17"></circle>
          <g class="tree-blossoms" aria-hidden="true">
            <g class="tree-blossom blossom-one" transform="translate(69 75)">
              <circle class="blossom-petal" cx="0" cy="-4" r="3"></circle><circle class="blossom-petal" cx="4" cy="-1" r="3"></circle>
              <circle class="blossom-petal" cx="2.5" cy="3" r="3"></circle><circle class="blossom-petal" cx="-2.5" cy="3" r="3"></circle>
              <circle class="blossom-petal" cx="-4" cy="-1" r="3"></circle><circle class="blossom-center" r="2"></circle>
            </g>
            <g class="tree-blossom blossom-two" transform="translate(108 68)">
              <circle class="blossom-petal" cx="0" cy="-4" r="3"></circle><circle class="blossom-petal" cx="4" cy="-1" r="3"></circle>
              <circle class="blossom-petal" cx="2.5" cy="3" r="3"></circle><circle class="blossom-petal" cx="-2.5" cy="3" r="3"></circle>
              <circle class="blossom-petal" cx="-4" cy="-1" r="3"></circle><circle class="blossom-center" r="2"></circle>
            </g>
            <g class="tree-blossom blossom-three" transform="translate(91 48)">
              <circle class="blossom-petal" cx="0" cy="-4" r="3"></circle><circle class="blossom-petal" cx="4" cy="-1" r="3"></circle>
              <circle class="blossom-petal" cx="2.5" cy="3" r="3"></circle><circle class="blossom-petal" cx="-2.5" cy="3" r="3"></circle>
              <circle class="blossom-petal" cx="-4" cy="-1" r="3"></circle><circle class="blossom-center" r="2"></circle>
            </g>
          </g>
        </g>
      </g>
      ${mature ? '<g class="tree-fruit"><circle cx="70" cy="78" r="5"></circle><circle cx="107" cy="64" r="5"></circle><circle cx="94" cy="99" r="5"></circle></g>' : ""}
    </svg>`;
}

function backgroundPreview(theme) {
  const scenes = {
    pink: '<circle cx="180" cy="24" r="17" fill="#fff5f8"/><path d="M0 92 Q52 60 105 91 T240 84V120H0Z" fill="#edc3d1"/><path d="M0 103 Q68 78 132 103 T240 96V120H0Z" fill="#dca8ba"/><g fill="#e99cb5"><circle cx="45" cy="50" r="6"/><circle cx="55" cy="43" r="5"/><circle cx="51" cy="57" r="5"/></g>',
    "cherry-blossom": '<circle cx="184" cy="24" r="18" fill="#fff6e8"/><path d="M0 95 Q60 66 112 94 T240 88V120H0Z" fill="#efb8ca"/><path d="M0 105 Q68 80 135 104 T240 97V120H0Z" fill="#c98ea7"/><g fill="#f3a5bf"><circle cx="48" cy="45" r="6"/><circle cx="58" cy="38" r="5"/><circle cx="60" cy="51" r="5"/><circle cx="39" cy="54" r="5"/></g>',
    "tropical-beach": '<circle cx="184" cy="28" r="17" fill="#ffe2a0"/><path d="M0 66 Q70 74 132 66 T240 67V120H0Z" fill="#65c8c0"/><path d="M0 84 Q75 74 144 87 T240 80V120H0Z" fill="#35aeb0"/><path d="M0 101 Q68 93 130 102 T240 99V120H0Z" fill="#f1d29a"/>',
    "starry-night": '<circle cx="184" cy="25" r="16" fill="#f4e8bd"/><g fill="#fff6d8"><circle cx="34" cy="23" r="2"/><circle cx="74" cy="40" r="1.8"/><circle cx="126" cy="19" r="2"/><circle cx="213" cy="53" r="1.5"/><path d="M65 16l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/></g><path d="M0 91 Q68 55 120 90 T240 80V120H0Z" fill="#595b92"/><path d="M0 104 Q80 76 146 103 T240 96V120H0Z" fill="#393c72"/>',
    "enchanted-forest": '<circle cx="184" cy="26" r="16" fill="#f4eab3"/><path d="M0 74 Q60 60 110 79 T240 73V120H0Z" fill="#9dbd9a"/><path d="M0 94 Q60 66 129 94 T240 86V120H0Z" fill="#61866d"/><path d="M0 107 Q80 84 150 106 T240 99V120H0Z" fill="#416652"/><g fill="#e9c983"><circle cx="44" cy="67" r="2"/><circle cx="201" cy="68" r="2"/><circle cx="160" cy="51" r="2"/></g>',
    "winter-wonderland": '<circle cx="184" cy="25" r="16" fill="#fff8d8"/><path d="M0 83L43 44 79 82 126 36 179 84 212 54 240 82V120H0Z" fill="#b9d6e8"/><path d="M0 96 Q60 77 117 97 T240 90V120H0Z" fill="#f7fbff"/><path d="M0 108 Q70 91 141 109 T240 101V120H0Z" fill="#d8eaf3"/>',
    "sunset-valley": '<circle cx="184" cy="48" r="20" fill="#ffe1a3"/><path d="M0 76 Q64 54 112 80 T240 70V120H0Z" fill="#d98989"/><path d="M0 94 Q70 65 130 93 T240 85V120H0Z" fill="#a96c83"/><path d="M0 107 Q80 83 145 106 T240 98V120H0Z" fill="#685a79"/>',
  };
  return `<svg class="theme-preview-svg" viewBox="0 0 240 120" role="img" aria-label="${theme.name} background preview"><rect width="240" height="120" fill="${theme.colors[0]}"></rect>${scenes[theme.id]}</svg>`;
}

function renderCurrentTree() {
  const progress = forest.currentTreeProgress;
  const stage = getStage(progress);
  currentTree.innerHTML = treeSvg(progress);
  currentTree.dataset.stage = stage;
  growthStage.textContent = stageLabel(stage);
  growthMessage.textContent = stageMessage(progress);
  growthFill.style.width = `${(progress / TASKS_PER_TREE) * 100}%`;
  growthProgress.setAttribute("aria-valuemax", String(TASKS_PER_TREE));
  growthProgress.setAttribute("aria-valuenow", String(progress));
  growthLabel.textContent = `${progress} of ${TASKS_PER_TREE} tasks · One small step at a time.`;
  currentTree.dataset.species = forest.selectedTreeSpecies;
  renderTaskForestTree();
}

function renderTaskForestTree(matured = false) {
  const progress = matured ? TASKS_PER_TREE : forest.currentTreeProgress;
  const stage = matured ? "mature" : getStage(progress);
  taskForestTree.innerHTML = treeSvg(progress, matured);
  taskForestTree.dataset.stage = stage;
  taskForestTree.dataset.species = forest.selectedTreeSpecies;
  taskForestMessage.textContent = matured
    ? "Your tree bloomed! A new sapling is ready."
    : progress === 0
      ? "Ready when you are. One small step is enough."
      : `${stageLabel(stage)} — one task at a time.`;
  taskForestFill.style.width = `${(progress / TASKS_PER_TREE) * 100}%`;
  taskForestProgress.setAttribute("aria-valuenow", String(progress));
  taskForestProgress.setAttribute("aria-valuetext", `${progress} of ${TASKS_PER_TREE} tasks toward your next tree`);
  taskForestProgressLabel.textContent = `${progress} of ${TASKS_PER_TREE} tasks toward your next tree`;
}

function renderTreeCollection() {
  treeGrid.replaceChildren();
  forestEmpty.hidden = forest.trees.length > 0;
  treeCount.textContent = `${forest.trees.length} ${forest.trees.length === 1 ? "tree" : "trees"}`;

  forest.trees.forEach((tree, index) => {
    const card = document.createElement("details");
    card.className = "forest-tree-card";
    const summary = document.createElement("summary");
    summary.className = "forest-tree-summary";
    const art = document.createElement("div");
    art.className = "forest-mature-tree";
    art.innerHTML = treeSvg(TASKS_PER_TREE, true);
    const label = document.createElement("span");
    label.className = "forest-tree-name";
    label.textContent = `Tree ${index + 1}`;
    const badge = document.createElement("span");
    badge.className = "forest-mature-badge";
    badge.textContent = "Grown";
    summary.append(art, label, badge);

    const detail = document.createElement("div");
    detail.className = "forest-tree-detail";
    const history = document.createElement("p");
    history.textContent = `Grown with ${TASKS_PER_TREE} completed tasks. This tree will stay in your forest.`;
    const fruit = document.createElement("p");
    fruit.textContent = tree.fruitCollected ? "Fruit collected · thank you for growing this tree." : "One fruit is ready to collect.";
    detail.append(history, fruit);
    if (!tree.fruitCollected) {
      const collect = document.createElement("button");
      collect.className = "forest-collect-button";
      collect.type = "button";
      collect.textContent = "Collect fruit";
      collect.addEventListener("click", () => collectTreeFruit(tree.id));
      detail.append(collect);
    } else {
      const collected = document.createElement("span");
      collected.className = "forest-collected-label";
      collected.textContent = "Collected";
      detail.append(collected);
    }
    card.append(summary, detail);
    treeGrid.append(card);
  });
}

function renderShop() {
  shopGrid.replaceChildren();
  document.querySelectorAll("[data-shop-category]").forEach((button) => {
    const active = button.dataset.shopCategory === shopCategory;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  if (shopCategory !== "backgrounds") {
    renderMarketItems(shopCategory);
    return;
  }

  for (const theme of FOREST_THEMES) {
    const owned = forest.ownedThemes.includes(theme.id);
    const selected = forest.selectedTheme === theme.id;
    const card = document.createElement("article");
    card.className = `forest-shop-card${selected ? " is-selected" : ""}`;
    const preview = document.createElement("div");
    preview.className = "forest-theme-preview";
    preview.innerHTML = backgroundPreview(theme);
    const title = document.createElement("h3");
    title.textContent = theme.name;
    const description = document.createElement("p");
    description.className = "forest-theme-description";
    description.textContent = theme.description;
    const footer = document.createElement("div");
    footer.className = "forest-theme-footer";
    const price = document.createElement("span");
    price.className = "forest-theme-price";
    price.textContent = theme.price
      ? `${theme.price} ${theme.price === 1 ? "fruit" : "fruits"}`
      : "Free";
    const action = document.createElement("button");
    action.className = "forest-theme-action";
    action.type = "button";
    if (!owned) {
      action.textContent = `Unlock · ${theme.price} ${theme.price === 1 ? "fruit" : "fruits"}`;
      action.disabled = forest.fruitBalance < theme.price;
      action.addEventListener("click", () => purchaseTheme(theme.id));
    } else {
      action.textContent = selected ? "Applied" : "Apply background";
      action.disabled = selected;
      action.addEventListener("click", () => applyTheme(theme.id));
    }
    footer.append(price, action);
    card.append(preview, title, description, footer);
    shopGrid.append(card);
  }
}

function renderMarketItems(category) {
  const items = FOREST_MARKET[category];
  if (!items) return;
  const ownedItems = category === "decorations"
    ? forest.ownedDecorations
    : category === "species"
      ? forest.ownedTreeSpecies
      : forest.ownedAccessories;
  const selectedItem = category === "decorations"
    ? forest.selectedDecoration
    : category === "species"
      ? forest.selectedTreeSpecies
      : forest.selectedAccessory;

  for (const item of items) {
    const owned = ownedItems.includes(item.id);
    const selected = selectedItem === item.id;
    const card = document.createElement("article");
    card.className = `forest-shop-card forest-market-card${selected ? " is-selected" : ""}`;
    const preview = document.createElement("div");
    preview.className = `forest-market-preview market-${category}`;
    const illustration = window.BloomIcons.create(window.BloomIcons.forSymbol(item.symbol), "pixel-icon market-pixel-icon");
    preview.append(illustration);
    const title = document.createElement("h3");
    title.textContent = item.name;
    const description = document.createElement("p");
    description.className = "forest-theme-description";
    description.textContent = item.description;
    const footer = document.createElement("div");
    footer.className = "forest-theme-footer";
    const price = document.createElement("span");
    price.className = "forest-theme-price";
    price.textContent = `${item.price} ${item.price === 1 ? "fruit" : "fruits"}`;
    const action = document.createElement("button");
    action.className = "forest-theme-action";
    action.type = "button";
    if (!owned) {
      action.textContent = `Unlock · ${item.price} ${item.price === 1 ? "fruit" : "fruits"}`;
      action.disabled = forest.fruitBalance < item.price;
      action.addEventListener("click", () => purchaseMarketItem(category, item.id));
    } else {
      action.textContent = selected ? "Applied" : category === "species" ? "Grow this species" : "Apply";
      action.disabled = selected;
      action.addEventListener("click", () => applyMarketItem(category, item.id));
    }
    footer.append(price, action);
    card.append(preview, title, description, footer);
    shopGrid.append(card);
  }
}

function purchaseMarketItem(category, itemId) {
  const item = FOREST_MARKET[category]?.find((entry) => entry.id === itemId);
  if (!item) return;
  const ownedItems = category === "decorations"
    ? forest.ownedDecorations
    : category === "species"
      ? forest.ownedTreeSpecies
      : forest.ownedAccessories;
  if (ownedItems.includes(itemId)) return;
  if (forest.fruitBalance < item.price) {
    showForestStatus("Keep growing at your own pace. This item will be here.");
    return;
  }

  forest.fruitBalance -= item.price;
  ownedItems.push(itemId);
  if (category === "accessories" && !forest.ownedWardrobeItems.includes(itemId)) {
    forest.ownedWardrobeItems.push(itemId);
  }
  if (!saveForest()) {
    forest.fruitBalance += item.price;
    ownedItems.splice(ownedItems.indexOf(itemId), 1);
    forest.ownedWardrobeItems = forest.ownedWardrobeItems.filter((id) => id !== itemId);
    return;
  }
  renderForest();
  document.dispatchEvent(new CustomEvent("notify:wardrobe-ready", {
    detail: { ownedWardrobeItems: [...forest.ownedWardrobeItems], fruitBalance: forest.fruitBalance },
  }));
  showForestStatus(`${item.name} unlocked. Apply it whenever you’d like.`);
}

function applyMarketItem(category, itemId) {
  const item = FOREST_MARKET[category]?.find((entry) => entry.id === itemId);
  if (!item) return;
  const previous = category === "decorations"
    ? forest.selectedDecoration
    : category === "species"
      ? forest.selectedTreeSpecies
      : forest.selectedAccessory;
  if (category === "decorations") forest.selectedDecoration = itemId;
  else if (category === "species") forest.selectedTreeSpecies = itemId;
  else forest.selectedAccessory = itemId;
  if (!saveForest()) {
    if (category === "decorations") forest.selectedDecoration = previous;
    else if (category === "species") forest.selectedTreeSpecies = previous;
    else forest.selectedAccessory = previous;
    renderForest();
    return;
  }
  renderForest();
  if (category === "accessories") window.BloomListCompanion?.equipItem("accessories", itemId);
  showForestStatus(`${item.name} applied to your garden.`);
}

function applyTheme(themeId, animate = true) {
  if (!forest.ownedThemes.includes(themeId)) return;
  const previousTheme = forest.selectedTheme;
  document.body.dataset.forestTheme = themeId;
  forest.selectedTheme = themeId;
  if (!saveForest()) {
    forest.selectedTheme = previousTheme;
    renderForest();
    return;
  }
  renderForest();
  if (animate && forest.animationsEnabled) {
    document.body.classList.remove("forest-theme-changing");
    void document.body.offsetWidth;
    document.body.classList.add("forest-theme-changing");
    setTimeout(() => document.body.classList.remove("forest-theme-changing"), 700);
  }
}

function renderForest() {
  document.body.classList.add("forest-themed");
  forestFruitBalance.textContent = String(forest.fruitBalance);
  shopFruitBalance.textContent = String(forest.fruitBalance);
  fruitCounter.setAttribute("aria-label", `${forest.fruitBalance} ${forest.fruitBalance === 1 ? "fruit" : "fruits"}. Visit the fruit shop.`);
  animationToggle.checked = forest.animationsEnabled;
  document.body.classList.toggle("forest-motion-off", !forest.animationsEnabled);
  document.body.dataset.forestTheme = forest.selectedTheme;
  document.body.dataset.treeSpecies = forest.selectedTreeSpecies;
  document.body.dataset.gardenDecoration = forest.selectedDecoration || "";
  if (window.BloomListCompanion) {
    window.BloomListCompanion.refreshAppearance();
  } else {
    document.querySelector("#companion-dock").dataset.accessory = forest.selectedAccessory || "";
  }
  const decoration = FOREST_MARKET.decorations.find((item) => item.id === forest.selectedDecoration);
  forestDecorationDisplay.replaceChildren(
    ...(decoration
      ? [window.BloomIcons.create(window.BloomIcons.forSymbol(decoration.symbol))]
      : []),
  );
  forestDecorationDisplay.hidden = !decoration;
  if (decoration) forestDecorationDisplay.setAttribute("aria-label", `Applied garden decoration: ${decoration.name}`);
  renderCurrentTree();
  renderTreeCollection();
  renderShop();
}

function animateGrowth(matured) {
  clearTimeout(taskTreeAnimationTimeout);
  clearTimeout(taskTreeMatureResetTimeout);
  if (!forest.animationsEnabled || (window.BloomListAuth?.shouldReduceMotion?.() ?? window.matchMedia("(prefers-reduced-motion: reduce)").matches)) {
    if (matured) renderTaskForestTree();
    return;
  }
  clearTimeout(growthAnimationTimeout);
  clearTimeout(blossomAnimationTimeout);
  taskForestTree.classList.remove("is-growing", "is-blossoming");
  void taskForestTree.offsetWidth;
  taskForestTree.classList.add("is-growing", "is-blossoming");
  taskTreeAnimationTimeout = setTimeout(() => {
    taskForestTree.classList.remove("is-growing", "is-blossoming");
  }, 1900);
  if (matured) {
    taskTreeMatureResetTimeout = setTimeout(() => renderTaskForestTree(), 1900);
  }
  currentTree.classList.remove("is-blossoming");
  treeGrid.querySelectorAll(".forest-tree-card.is-blossoming").forEach((card) => card.classList.remove("is-blossoming"));
  currentTree.classList.remove("is-growing");
  void currentTree.offsetWidth;
  currentTree.classList.add("is-growing");
  growthAnimationTimeout = setTimeout(() => currentTree.classList.remove("is-growing"), 950);
  if (matured) {
    const newTreeCard = treeGrid.lastElementChild;
    currentTree.classList.add("is-blossoming");
    newTreeCard?.classList.add("is-blossoming");
    blossomAnimationTimeout = setTimeout(() => {
      currentTree.classList.remove("is-blossoming");
      newTreeCard?.classList.remove("is-blossoming");
    }, 1900);
  }
  const effects = document.querySelector("#forest-effects");
  const petalColors = ["petal-pink", "petal-cream", "petal-lilac"];
  for (let index = 0; index < 7; index += 1) {
    const petal = document.createElement("span");
    petal.className = `forest-petal ${petalColors[index % petalColors.length]}`;
    petal.style.setProperty("--petal-x", `${12 + index * 12}%`);
    petal.style.setProperty("--petal-delay", `${(index % 4) * 100}ms`);
    effects.append(petal);
    petal.addEventListener("animationend", () => petal.remove(), { once: true });
  }
  if (matured) {
    const sparkle = document.createElement("span");
    sparkle.className = "forest-maturity-sparkle";
    sparkle.append(window.BloomIcons.create("sparkle"));
    effects.append(sparkle);
    sparkle.addEventListener("animationend", () => sparkle.remove(), { once: true });
  }
}

function creditTaskCompletion(task, animate = true) {
  if (!task || typeof task.taskId !== "string" || forest.creditedTaskIds.includes(task.taskId)) return false;
  const previousProgress = forest.currentTreeProgress;
  forest.creditedTaskIds.push(task.taskId);
  forest.currentTreeProgress += 1;
  let matured = false;
  if (forest.currentTreeProgress >= TASKS_PER_TREE) {
    forest.currentTreeProgress = 0;
    forest.trees.push({
      id: crypto.randomUUID(),
      createdAt: task.completedAt || new Date().toISOString(),
      fruitCollected: false,
      fruitCollectedAt: null,
    });
    matured = true;
  }
  if (animate) {
    if (!saveForest()) {
      forest.creditedTaskIds.pop();
      forest.currentTreeProgress = previousProgress;
      if (matured) forest.trees.pop();
      return false;
    }
    renderForest();
    document.dispatchEvent(new CustomEvent(FOREST_READY_EVENT, { detail: forestAchievementDetail() }));
    renderTaskForestTree(matured);
    animateGrowth(matured);
    showForestStatus(
      matured ? "Your tree blossomed and is fully grown! A fruit is ready to collect." : "A little more growth in your forest. Nice work.",
      matured,
    );
    if (matured) {
      queueMicrotask(() => {
        document.dispatchEvent(new CustomEvent(FOREST_MILESTONE_EVENT, {
          detail: { tasksPerTree: TASKS_PER_TREE, treeCount: forest.trees.length },
        }));
      });
    }
  }
  return true;
}

function initializeFromCompletedTasks(completedTasks) {
  if (hasSavedForest) {
    const earnedTreeCount = Math.floor(forest.creditedTaskIds.length / TASKS_PER_TREE);
    const addedTrees = [];
    while (forest.trees.length < earnedTreeCount) {
      const tree = {
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
        fruitCollected: false,
        fruitCollectedAt: null,
      };
      forest.trees.push(tree);
      addedTrees.push(tree);
    }
    if (addedTrees.length > 0 && !saveForest()) {
      forest.trees.splice(-addedTrees.length, addedTrees.length);
    }
    renderForest();
    return;
  }
  const chronologicallyCompleted = [...completedTasks].sort((a, b) => {
    const aTime = typeof a.completedAt === "string" ? Date.parse(a.completedAt) : Number.MAX_SAFE_INTEGER;
    const bTime = typeof b.completedAt === "string" ? Date.parse(b.completedAt) : Number.MAX_SAFE_INTEGER;
    return aTime - bTime;
  });
  for (const task of chronologicallyCompleted) creditTaskCompletion(task, false);
  saveForest();
  renderForest();
}

function collectTreeFruit(treeId) {
  const tree = forest.trees.find((item) => item.id === treeId);
  if (!tree || tree.fruitCollected) return;
  const collectedAt = new Date().toISOString();
  tree.fruitCollected = true;
  tree.fruitCollectedAt = collectedAt;
  forest.fruitBalance += 1;
  forest.fruitsCollectedTotal += 1;
  forest.fruitCollections.push({ treeId, collectedAt });
  if (!saveForest()) {
    tree.fruitCollected = false;
    tree.fruitCollectedAt = null;
    forest.fruitBalance -= 1;
    forest.fruitsCollectedTotal -= 1;
    forest.fruitCollections.pop();
    return;
  }
  renderForest();
  document.dispatchEvent(new CustomEvent("notify:fruit-collected", { detail: forestAchievementDetail() }));
  showForestStatus("Fruit collected. Your balance is ready for the background garden.");
}

function purchaseTheme(themeId) {
  const theme = FOREST_THEMES.find((item) => item.id === themeId);
  if (!theme || forest.ownedThemes.includes(themeId)) return;
  if (forest.fruitBalance < theme.price) {
    showForestStatus("Keep growing at your own pace. This background will be here.");
    return;
  }
  forest.fruitBalance -= theme.price;
  forest.ownedThemes.push(themeId);
  if (!saveForest()) {
    forest.fruitBalance += theme.price;
    forest.ownedThemes = forest.ownedThemes.filter((id) => id !== themeId);
    return;
  }
  renderForest();
  showForestStatus(`${theme.name} unlocked. Apply it whenever you’d like.`);
}

function setAnimationsEnabled(enabled) {
  const previousSetting = forest.animationsEnabled;
  forest.animationsEnabled = enabled;
  if (!saveForest()) forest.animationsEnabled = previousSetting;
  renderForest();
  if (forest.animationsEnabled !== previousSetting) {
    showForestStatus(forest.animationsEnabled ? "Gentle forest animations are on." : "Forest animations are off. Your progress keeps growing.");
  }
}

function forestAchievementDetail() {
  return {
    treeCount: forest.trees.length,
    trees: forest.trees.map((tree) => ({
      id: tree.id,
      createdAt: tree.createdAt,
      fruitCollected: tree.fruitCollected,
    })),
    fruitCollections: forest.fruitCollections.map((collection) => ({
      treeId: collection.treeId,
      collectedAt: collection.collectedAt,
    })),
    totalFruitCollected: forest.fruitsCollectedTotal,
  };
}

function purchaseCompanionWardrobeItem(itemId) {
  const item = COMPANION_WARDROBE_CATALOG.find((entry) => entry.id === itemId);
  if (!item) return { ok: false, reason: "invalid" };
  if (forest.ownedWardrobeItems.includes(itemId)) return { ok: false, reason: "owned" };
  if (forest.fruitBalance < item.price) return { ok: false, reason: "insufficient" };

  forest.fruitBalance -= item.price;
  forest.ownedWardrobeItems.push(itemId);
  if (FOREST_MARKET.accessories.some((entry) => entry.id === itemId) &&
      !forest.ownedAccessories.includes(itemId)) {
    forest.ownedAccessories.push(itemId);
  }
  if (!saveForest()) {
    forest.fruitBalance += item.price;
    forest.ownedWardrobeItems = forest.ownedWardrobeItems.filter((id) => id !== itemId);
    forest.ownedAccessories = forest.ownedAccessories.filter((id) => id !== itemId);
    return { ok: false, reason: "storage" };
  }
  renderForest();
  document.dispatchEvent(new CustomEvent("notify:wardrobe-ready", {
    detail: { ownedWardrobeItems: [...forest.ownedWardrobeItems], fruitBalance: forest.fruitBalance },
  }));
  showForestStatus(`${item.name} is unlocked and ready to wear.`);
  return { ok: true, fruitBalance: forest.fruitBalance };
}

window.BloomListForest = Object.freeze({
  getProgressSnapshot() {
    return {
      level: forest.trees.length + 1,
      experience: Math.round((forest.currentTreeProgress / TASKS_PER_TREE) * 100),
    };
  },
  getWardrobeSnapshot() {
    return {
      fruitBalance: forest.fruitBalance,
      ownedWardrobeItems: [...forest.ownedWardrobeItems],
    };
  },
  purchaseWardrobeItem: purchaseCompanionWardrobeItem,
});

document.addEventListener(TASKS_READY_EVENT, (event) => {
  initializeFromCompletedTasks(event.detail?.completedTasks || []);
  document.dispatchEvent(new CustomEvent(FOREST_READY_EVENT, { detail: forestAchievementDetail() }));
});

document.addEventListener(TASK_COMPLETED_EVENT, (event) => {
  if (!hasSavedForest) initializeFromCompletedTasks([]);
  creditTaskCompletion(event.detail, true);
});

animationToggle.addEventListener("change", () => setAnimationsEnabled(animationToggle.checked));
document.querySelectorAll("[data-shop-category]").forEach((button) => {
  button.addEventListener("click", () => {
    shopCategory = button.dataset.shopCategory;
    renderShop();
  });
});

const parallaxLayer = document.querySelector("#forest-parallax");
let parallaxFrame = false;
window.addEventListener("scroll", () => {
  if (parallaxFrame || !forest.animationsEnabled || (window.BloomListAuth?.shouldReduceMotion?.() ?? window.matchMedia("(prefers-reduced-motion: reduce)").matches)) return;
  parallaxFrame = true;
  requestAnimationFrame(() => {
    parallaxLayer.style.setProperty("--forest-parallax-y", `${Math.min(window.scrollY * -0.025, 0)}px`);
    parallaxFrame = false;
  });
}, { passive: true });

renderForest();
