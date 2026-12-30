for (const codeBlock of document.querySelectorAll(".scratch")) {
    const doc = scratchblocks.parse(codeBlock.textContent, { languages: ["en", "nl"] });
    const svg = scratchblocks.newView(doc, { style: "scratch3" }).render();
    const width = Number(svg.getAttribute("width"));
    const height = Number(svg.getAttribute("height"));

    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svg.setAttribute("width", width * 0.75);
    svg.setAttribute("height", height * 0.75);
    // Let long scripts scroll before their labels get too small to read.
    svg.style.minWidth = `${width * 0.625}px`;

    codeBlock.replaceChildren(svg);
}
