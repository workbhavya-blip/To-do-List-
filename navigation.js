(() => {
const APP_PAGES = new Set([
  "today",
  "brain-dump",
  "my-tasks",
  "focus-room",
  "my-forest",
  "fruit-shop",
  "my-companion",
  "achievements",
  "motivation-vault",
  "daily-login-calendar",
  "yearly-goals",
  "monthly-growth-report",
]);

function showAppPage() {
  const requestedPage = window.location.hash.slice(1);
  const page = APP_PAGES.has(requestedPage) ? requestedPage : "today";

  if (requestedPage !== page) {
    window.history.replaceState(null, "", `#${page}`);
  }

  document.querySelectorAll("[data-app-view]").forEach((view) => {
    view.hidden = view.dataset.appView !== page;
  });
  document.querySelectorAll("[data-page-link]").forEach((link) => {
    const active = link.dataset.pageLink === page;
    link.classList.toggle("is-active", active);
    if (active) {
      link.setAttribute("aria-current", "page");
      if (window.matchMedia("(max-width: 760px)").matches) {
        link.scrollIntoView({
          block: "nearest",
          inline: "center",
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
        });
      }
    } else {
      link.removeAttribute("aria-current");
    }
  });

  const dashboard = document.querySelector("#task-dashboard");
  dashboard.dataset.layout = page === "my-tasks" ? "tasks" : "today";
  document.title = `${page === "today" ? "Today" : page.replaceAll("-", " ")} · BloomList`;
}

window.addEventListener("hashchange", showAppPage);
showAppPage();
})();
