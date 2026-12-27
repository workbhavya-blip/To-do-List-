const FOREST_STORAGE_KEY = "notify.forest.v1";
const TASKS_READY_EVENT = "notify:tasks-ready";
const TASK_COMPLETED_EVENT = "notify:task-completed";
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

const forestFruitBalance = document.querySelector("#forest-fruit-balance");
const shopFruitBalance = document.querySelector("#forest-shop-fruit-balance");
const currentTree = document.querySelector("#forest-current-tree");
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

function createForestState() {
  return {
    creditedTaskIds: [],
    currentTreeProgress: 0,
    trees: [],
    fruitBalance: 0,
    ownedThemes: [DEFAULT_THEME],
    selectedTheme: DEFAULT_THEME,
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
        createdAt: typeof tree.createdAt === "string" ? tree.createdAt : new Date().toISOString(),
        fruitCollected: tree.fruitCollected === true,
      }))
      : [];
    const balance = Number(saved.fruitBalance);

    return {
      creditedTaskIds,
      currentTreeProgress: creditedTaskIds.length % TASKS_PER_TREE,
      trees,
      fruitBalance: Number.isInteger(balance) && balance >= 0 ? balance : 0,
      ownedThemes,
      selectedTheme,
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
      collected.textContent = "Collected ✓";
      detail.append(collected);
    }
    card.append(summary, detail);
    treeGrid.append(card);
  });
}

function renderShop() {
  shopGrid.replaceChildren();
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
  fruitCounter.setAttribute("aria-label", `${forest.fruitBalance} ${forest.fruitBalance === 1 ? "fruit" : "fruits"}. Visit the background shop.`);
  animationToggle.checked = forest.animationsEnabled;
  document.body.classList.toggle("forest-motion-off", !forest.animationsEnabled);
  document.body.dataset.forestTheme = forest.selectedTheme;
  renderCurrentTree();
  renderTreeCollection();
  renderShop();
}

function animateGrowth(matured) {
  if (!forest.animationsEnabled || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  clearTimeout(growthAnimationTimeout);
  clearTimeout(blossomAnimationTimeout);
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
    sparkle.textContent = "✦";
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
    animateGrowth(matured);
    showForestStatus(
      matured ? "Your tree blossomed and is fully grown! A fruit is ready to collect." : "A little more growth in your forest. Nice work.",
      matured,
    );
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
  for (const task of completedTasks) creditTaskCompletion(task, false);
  saveForest();
  renderForest();
}

function collectTreeFruit(treeId) {
  const tree = forest.trees.find((item) => item.id === treeId);
  if (!tree || tree.fruitCollected) return;
  tree.fruitCollected = true;
  forest.fruitBalance += 1;
  if (!saveForest()) {
    tree.fruitCollected = false;
    forest.fruitBalance -= 1;
    return;
  }
  renderForest();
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

document.addEventListener(TASKS_READY_EVENT, (event) => {
  initializeFromCompletedTasks(event.detail?.completedTasks || []);
});

document.addEventListener(TASK_COMPLETED_EVENT, (event) => {
  if (!hasSavedForest) initializeFromCompletedTasks([]);
  creditTaskCompletion(event.detail, true);
});

animationToggle.addEventListener("change", () => setAnimationsEnabled(animationToggle.checked));
document.querySelector("#forest-fruit-counter").addEventListener("click", (event) => {
  event.preventDefault();
  document.querySelector("#forest-shop").scrollIntoView({
    behavior: !forest.animationsEnabled || window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    block: "start",
  });
});

const parallaxLayer = document.querySelector("#forest-parallax");
let parallaxFrame = false;
window.addEventListener("scroll", () => {
  if (parallaxFrame || !forest.animationsEnabled || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  parallaxFrame = true;
  requestAnimationFrame(() => {
    parallaxLayer.style.setProperty("--forest-parallax-y", `${Math.min(window.scrollY * -0.025, 0)}px`);
    parallaxFrame = false;
  });
}, { passive: true });

renderForest();
