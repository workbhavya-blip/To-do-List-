const gardenCondition = document.querySelector("#garden-condition");
const gardenFireflies = document.querySelector("#garden-fireflies");
const gardenWeatherParticles = document.querySelector("#garden-weather-particles");
const gardenCelebrationParticles = document.querySelector("#garden-celebration-particles");

const SEASONS = [
  { name: "Winter", months: [11, 0, 1], weather: ["mist", "breeze", "snow"] },
  { name: "Spring", months: [2, 3, 4], weather: ["sunny", "breeze", "drizzle"] },
  { name: "Summer", months: [5, 6, 7], weather: ["sunny", "cloudy", "breeze"] },
  { name: "Autumn", months: [8, 9, 10], weather: ["breeze", "cloudy", "drizzle"] },
];

const WEATHER_LABELS = {
  breeze: "gentle breeze",
  cloudy: "passing clouds",
  drizzle: "soft drizzle",
  mist: "soft mist",
  snow: "soft snowfall",
  sunny: "sunny skies",
};

let lastConditionKey = "";
let celebrationTimeout;

function setParticles(container, className, count, durationRange) {
  for (let index = 0; index < count; index += 1) {
    const particle = document.createElement("span");
    particle.className = className;
    particle.style.setProperty("--particle-x", `${Math.random() * 100}%`);
    particle.style.setProperty("--particle-delay", `${-Math.random() * durationRange[1]}s`);
    particle.style.setProperty(
      "--particle-duration",
      `${durationRange[0] + Math.random() * (durationRange[1] - durationRange[0])}s`,
    );
    container.append(particle);
  }
}

function updateWeatherParticles(season, weather, theme) {
  gardenWeatherParticles.replaceChildren();
  if (weather === "drizzle") setParticles(gardenWeatherParticles, "garden-weather-particle garden-rain-drop", 24, [1.4, 2.8]);
  if (weather === "snow") setParticles(gardenWeatherParticles, "garden-weather-particle garden-snowflake", 18, [7, 13]);
  if (season === "spring" || theme === "cherry-blossom") {
    setParticles(gardenWeatherParticles, "garden-weather-particle garden-season-petal", 7, [8, 15]);
  }
  if (season === "autumn") {
    setParticles(gardenWeatherParticles, "garden-weather-particle garden-season-leaf", 8, [7, 12]);
  }
}

function updateGardenConditions() {
  const now = new Date();
  const season = SEASONS.find((item) => item.months.includes(now.getMonth()));
  const dayNumber = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000);
  const sixHourPeriod = Math.floor(now.getHours() / 6);
  const theme = document.body.dataset.forestTheme;
  const weather = theme === "winter-wonderland"
    ? "snow"
    : season.weather[(dayNumber + sixHourPeriod) % season.weather.length];
  const isNight = now.getHours() >= 19 || now.getHours() < 6;

  document.body.dataset.gardenSeason = season.name.toLowerCase();
  document.body.dataset.gardenWeather = weather;
  document.body.classList.toggle("garden-night", isNight);
  document.body.classList.toggle("garden-weather-breeze", weather === "breeze");
  document.body.classList.toggle("garden-weather-mist", weather === "mist");
  gardenCondition.textContent = `${season.name} · ${WEATHER_LABELS[weather]}`;

  const conditionKey = `${season.name}:${weather}:${theme}`;
  if (conditionKey !== lastConditionKey) {
    updateWeatherParticles(season.name.toLowerCase(), weather, theme);
    lastConditionKey = conditionKey;
  }
}

function createFireflies() {
  for (let index = 0; index < 14; index += 1) {
    const firefly = document.createElement("span");
    firefly.className = "garden-firefly";
    firefly.style.setProperty("--firefly-x", `${(index * 37 + 8) % 96}%`);
    firefly.style.setProperty("--firefly-y", `${(index * 23 + 13) % 82 + 8}%`);
    firefly.style.setProperty("--firefly-delay", `${-(index % 7) * 0.7}s`);
    firefly.style.setProperty("--firefly-duration", `${3.4 + (index % 5) * 0.55}s`);
    gardenFireflies.append(firefly);
  }
}

function reactToTaskCompletion() {
  if (
    document.body.classList.contains("forest-motion-off") ||
    (window.BloomListAuth?.shouldReduceMotion?.() ?? window.matchMedia("(prefers-reduced-motion: reduce)").matches)
  ) return;

  clearTimeout(celebrationTimeout);
  gardenCelebrationParticles.replaceChildren();
  document.body.classList.add("garden-celebrating");
  setParticles(gardenCelebrationParticles, "garden-celebration-petal", 6, [1.1, 1.8]);
  for (let index = 0; index < 3; index += 1) {
    const sparkle = document.createElement("span");
    sparkle.className = "garden-celebration-sparkle";
    sparkle.append(window.BloomIcons.create("sparkle"));
    sparkle.style.setProperty("--particle-x", `${22 + index * 27}%`);
    sparkle.style.setProperty("--particle-delay", `${index * 110}ms`);
    gardenCelebrationParticles.append(sparkle);
  }
  celebrationTimeout = setTimeout(() => {
    document.body.classList.remove("garden-celebrating");
    gardenCelebrationParticles.replaceChildren();
  }, 2000);
}

function animateFruitReward() {
  const reduceMotion = window.BloomListAuth?.shouldReduceMotion?.() ??
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (document.body.classList.contains("forest-motion-off") || reduceMotion) return;

  const fruitIcon = document.querySelector("#forest-fruit-counter .pixel-icon");
  if (!fruitIcon) return;
  fruitIcon.classList.remove("is-bouncing");
  void fruitIcon.getBoundingClientRect();
  fruitIcon.classList.add("is-bouncing");
  fruitIcon.addEventListener("animationend", () => fruitIcon.classList.remove("is-bouncing"), { once: true });
}

createFireflies();
updateGardenConditions();
setInterval(updateGardenConditions, 5 * 60 * 1000);
new MutationObserver(updateGardenConditions).observe(document.body, {
  attributes: true,
  attributeFilter: ["data-forest-theme"],
});
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) updateGardenConditions();
});
document.addEventListener("notify:task-completed", reactToTaskCompletion);
document.addEventListener("notify:fruit-collected", animateFruitReward);
