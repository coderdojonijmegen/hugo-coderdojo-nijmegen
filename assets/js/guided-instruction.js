(() => {
    const instruction = document.querySelector(".instructie-inhoud");
    if (!instruction) return;
    const elements = Array.from(instruction.children);
    const stepsIndex = elements.findIndex(
        (element) => element.tagName === "H2" && element.textContent.trim() === "Stappen",
    );
    if (stepsIndex === -1) return;

    const subjects = [];
    let subject;
    let step;
    for (const element of elements.slice(stepsIndex + 1)) {
        if (element.tagName === "H2") break;
        if (element.tagName === "H3") {
            subject = { heading: element, introduction: [], steps: [] };
            subjects.push(subject);
            step = undefined;
        } else if (subject && element.tagName === "H4") {
            step = { heading: element, content: [] };
            subject.steps.push(step);
        } else if (step) {
            step.content.push(element);
        } else if (subject) {
            subject.introduction.push(element);
        }
    }

    const steps = [];
    for (const { heading, introduction, steps: subjectSteps } of subjects) {
        if (!subjectSteps.length) continue;

        const details = document.createElement("details");
        const summary = document.createElement("summary");
        const body = document.createElement("div");
        details.className = "guided-subject";
        body.hidden = true;
        summary.setAttribute("aria-disabled", "true");
        summary.addEventListener("click", (event) => {
            if (body.hidden) event.preventDefault();
        });

        heading.before(details);
        details.append(summary, body);
        summary.append(heading);
        body.append(...introduction);

        for (const { heading: stepHeading, content } of subjectSteps) {
            const panel = document.createElement("div");
            stepHeading.hidden = true;
            panel.hidden = true;
            panel.append(...content);
            body.append(stepHeading, panel);
            steps.push({ heading: stepHeading, panel, details, summary, body });
        }
    }
    if (!steps.length) return;

    const progressKey = `coderdojo:guided-progress:${location.pathname}`;
    let restoredIndex = 0;
    let restoredCompletion = false;
    try {
        const progress = JSON.parse(localStorage.getItem(progressKey));
        if (progress?.day === new Date().toDateString() && progress.stepId) {
            const index = steps.findIndex(({ heading }) => heading.id === progress.stepId);
            restoredIndex = Math.max(0, index);
            restoredCompletion = index === steps.length - 1 && progress.completed === true;
        }
    } catch {
        // The instruction still works if browser storage is unavailable or invalid.
    }

    const next = document.createElement("button");
    next.className = "guided-action";
    next.type = "button";
    let activeStep;

    function showStep(step) {
        const { heading, panel, details, summary, body } = step;
        if (activeStep) {
            activeStep.heading.hidden = true;
            activeStep.panel.hidden = true;
            if (activeStep.details !== details) {
                activeStep.details.open = false;
                activeStep.body.hidden = true;
                activeStep.summary.setAttribute("aria-disabled", "true");
            }
        }
        activeStep = step;
        body.hidden = false;
        summary.removeAttribute("aria-disabled");
        details.open = true;
        heading.hidden = false;
        panel.hidden = false;
    }

    function saveProgress(heading, completed = false) {
        try {
            localStorage.setItem(progressKey, JSON.stringify({
                day: new Date().toDateString(),
                stepId: heading.id,
                completed,
            }));
        } catch {
            // Continue in memory if browser storage is unavailable.
        }
    }

    function setupQuestion(question, heading, answered, advance) {
        const form = document.createElement("form");
        form.setAttribute("aria-label", `Vraag bij ${heading.textContent}`);
        form.append(...question.childNodes);
        question.append(form);

        const type = question.dataset.questionType;
        const choices = Array.from(form.querySelectorAll('input[type="checkbox"]'));
        let isCorrect;
        if (type === "text") {
            const input = document.createElement("input");
            const label = document.createElement("label");
            input.type = "text";
            label.append("Je antwoord ", input);
            form.append(label);
            isCorrect = () => input.value.trim() === question.dataset.answer;
        } else {
            choices.forEach((input) => {
                const item = input.closest("li");
                const label = document.createElement("label");
                input.type = type === "single" ? "radio" : "checkbox";
                input.name = "antwoord";
                input.disabled = false;
                label.append(...item.childNodes);
                item.append(label);
            });
            isCorrect = () => choices.every((input) => input.checked === (input.dataset.correct === "true"));
        }

        const submit = document.createElement("button");
        submit.className = "guided-action";
        submit.type = "submit";
        submit.textContent = "Controleer";
        const feedback = document.createElement("p");
        feedback.setAttribute("role", "status");
        form.append(submit, feedback);

        function markAnswered() {
            for (const input of form.querySelectorAll("input")) input.disabled = true;
            submit.disabled = true;
            feedback.textContent = "Goed beantwoord!";
        }

        if (answered) markAnswered();
        form.addEventListener("submit", (event) => {
            event.preventDefault();
            if (submit.disabled) return;
            if (!isCorrect()) {
                feedback.textContent = "Dat klopt nog niet. Probeer het nog eens.";
                return;
            }
            markAnswered();
            advance();
        });
    }

    function revealStep(index, moveFocus, answered = false) {
        const step = steps[index];
        const { heading, panel } = step;
        showStep(step);
        next.remove();
        const hasNext = index + 1 < steps.length;
        const question = panel.querySelector(":scope > .guided-question");
        const celebrate = (moveFocus) => {
            const message = document.createElement("p");
            message.className = "guided-celebration";
            message.tabIndex = -1;
            message.textContent = "🎉 Goed gedaan! Je hebt alle stappen afgerond. Daar mag je trots op zijn!";
            panel.append(message);
            if (moveFocus) message.focus();
        };
        const advance = () => {
            if (hasNext) {
                revealStep(index + 1, true);
            } else {
                next.remove();
                saveProgress(heading, true);
                celebrate(true);
            }
        };
        if (question) {
            setupQuestion(question, heading, answered, advance);
        } else if (!answered) {
            next.textContent = hasNext ? "Volgende" : "Afronden";
            panel.append(next);
            next.onclick = advance;
        }
        if (!hasNext && answered) celebrate(false);

        if (moveFocus) {
            saveProgress(heading);
            heading.tabIndex = -1;
            heading.focus();
        }
    }
    revealStep(restoredIndex, false, restoredCompletion);

    function revealLinkedStep(hash) {
        let id;
        try {
            id = decodeURIComponent(hash.slice(1));
        } catch {
            return;
        }
        const target = document.getElementById(id);
        if (target?.closest("[hidden]")) return;
        const details = target?.closest(".guided-subject");
        if (details && !details.firstElementChild.hasAttribute("aria-disabled") && !details.open) {
            details.open = true;
            target.scrollIntoView();
        }
    }

    revealLinkedStep(location.hash);
    window.addEventListener("hashchange", () => revealLinkedStep(location.hash));
    instruction.closest("article")?.querySelector(".toc")?.addEventListener("click", (event) => {
        const link = event.target.closest('a[href^="#"]');
        if (link) revealLinkedStep(link.hash);
    });
})();
