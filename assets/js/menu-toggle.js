const mainNav = document.getElementById("js-menu");
const navBarToggle = document.getElementById("js-menu-toggle");

navBarToggle.hidden = false;
mainNav.classList.add("menu-collapsible");

function setMenuOpen(open) {
  mainNav.classList.toggle("active", open);
  navBarToggle.setAttribute("aria-expanded", String(open));
}

navBarToggle.addEventListener("click", function() {
  setMenuOpen(navBarToggle.getAttribute("aria-expanded") !== "true");
});

document.addEventListener("keydown", function(event) {
  if (event.key === "Escape" && mainNav.classList.contains("active")) {
    setMenuOpen(false);
    navBarToggle.focus();
  }
});
