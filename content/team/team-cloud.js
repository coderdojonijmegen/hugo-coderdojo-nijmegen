(() => {
    const container = document.querySelector(".team-mentors");
    const list = container.querySelector(".mentor-list");
    const display = document.getElementById("mentor-cloud");
    const button = document.getElementById("mentor-cloud-toggle");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let cloud;
    let paused = false;

    // Keep one stable, semantic list for screen readers and the no-JS fallback.
    function update() {
        if (reducedMotion.matches || typeof TagCloud !== "function") {
            container.classList.remove("team-cloud-active");
            display.hidden = true;
            button.hidden = true;
            return;
        }

        display.hidden = false;
        if (!cloud) {
            const names = Array.from(list.querySelectorAll("li"), item => item.textContent.trim());
            cloud = TagCloud(display, names);
            // TagCloud 2.0.2 has no pause API. Its timer calls this instance
            // method, so gate updates without creating extra timers/listeners.
            const next = cloud._next.bind(cloud);
            cloud._next = () => {
                if (!paused && !reducedMotion.matches) next();
            };
        }
        container.classList.add("team-cloud-active");
        button.hidden = false;
        button.textContent = paused ? "Laat de namen draaien" : "Pauzeer de namen";
    }

    button.addEventListener("click", () => {
        paused = !paused;
        update();
    });
    reducedMotion.addEventListener("change", update);
    update();
})();
