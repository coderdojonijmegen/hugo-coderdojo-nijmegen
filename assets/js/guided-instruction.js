(() => {
    const instruction = document.querySelector(".instructie-inhoud");
    if (!instruction) return;
    const dividerHeadings = instruction.classList.contains("guided-divider-heading");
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
            if (details.open) return;
            event.preventDefault();
            reviewSubject(details);
        });

        heading.before(details);
        details.append(summary, body);
        summary.append(heading);
        if (dividerHeadings) {
            const hint = document.createElement("span");
            hint.className = "guided-subject-hint";
            hint.setAttribute("aria-hidden", "true");
            summary.append(hint);
        }
        body.append(...introduction);

        for (const { heading: stepHeading, content } of subjectSteps) {
            const panel = document.createElement("div");
            stepHeading.hidden = true;
            panel.hidden = true;
            panel.id = `guided-panel-${steps.length}`;
            panel.append(...content);
            body.append(stepHeading, panel);
            steps.push({ heading: stepHeading, panel, details, summary, body });
        }
    }
    if (!steps.length) return;
    const originalQuestions = steps.map(({ panel }) =>
        panel.querySelector(":scope > .guided-question")?.cloneNode(true),
    );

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

    const successMessage = document.createElement("p");
    successMessage.className = "guided-success";
    successMessage.id = "guided-answer-success";
    successMessage.textContent = "Goed beantwoord!";
    let activeStep;
    let furthestIndex = restoredIndex;
    let completed = restoredCompletion;

    const additionalIndex = elements.findIndex(
        (element, index) => index > stepsIndex && element.tagName === "H2",
    );
    let licenseSection = false;
    const additionalContent = additionalIndex === -1 ? [] : elements.slice(additionalIndex).filter((element) => {
        if (element.tagName === "H2") {
            licenseSection = element.textContent.trim() === "Licentie";
        }
        return !licenseSection;
    });
    const additionalIds = new Set(additionalContent.flatMap((element) => [
        element.id,
        ...Array.from(element.querySelectorAll("[id]"), (child) => child.id),
    ]).filter(Boolean));
    const additionalLinks = Array.from(
        instruction.closest("article")?.querySelectorAll('.toc a[href^="#"]') ?? [],
    ).filter((link) => {
        try {
            return additionalIds.has(decodeURIComponent(link.hash.slice(1)));
        } catch {
            return false;
        }
    });

    function updateAdditionalContent() {
        for (const element of additionalContent) element.hidden = !completed;
        for (const link of additionalLinks) {
            (link.closest("li") ?? link).hidden = !completed;
        }
    }
    updateAdditionalContent();

    for (const { summary } of steps.slice(0, furthestIndex + 1)) {
        summary.removeAttribute("aria-disabled");
    }

    function reviewSubject(details) {
        const reached = steps.some((step, index) => step.details === details && index <= furthestIndex);
        if (!reached) return;
        showStep(undefined, details);
        details.firstElementChild.focus({ preventScroll: true });
    }

    function showStep(step, overviewDetails) {
        const currentStep = steps[furthestIndex];
        activeStep = step ?? currentStep;
        const openSubjects = new Set([step?.details, currentStep.details, overviewDetails]);

        steps.slice(0, furthestIndex + 1).forEach((reachedStep, index) => {
            const { heading, panel, details, summary, body } = reachedStep;
            const visible = reachedStep === step || reachedStep === currentStep;
            const subjectOpen = openSubjects.has(details);
            panel.hidden = !visible;
            details.open = subjectOpen;
            body.hidden = !subjectOpen;
            summary.removeAttribute("aria-disabled");
            heading.hidden = false;

            const link = heading.querySelector(":scope > .guided-step-link");
            if (dividerHeadings) {
                let button = link;
                if (!button) {
                    button = document.createElement("button");
                    button.className = "guided-step-link";
                    button.type = "button";
                    button.append(...heading.childNodes);
                    button.setAttribute("aria-controls", panel.id);
                    button.addEventListener("click", () => {
                        if (panel.hidden) revealStep(index, false);
                        else panel.hidden = true;
                        button.setAttribute("aria-expanded", String(!panel.hidden));
                    });
                    heading.append(button);
                }
                button.setAttribute("aria-expanded", String(visible));
            } else if (visible) {
                if (link) link.replaceWith(...link.childNodes);
            } else if (!link) {
                const button = document.createElement("button");
                button.className = "guided-step-link";
                button.type = "button";
                button.append(...heading.childNodes);
                button.addEventListener("click", () => revealStep(index, true));
                heading.append(button);
            }
        });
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
            feedback.textContent = successMessage.textContent;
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

    function revealStep(index, moveFocus, fromCorrectAnswer = false, previousStep) {
        if (successMessage.isConnected) {
            activeStep.heading.removeAttribute("aria-describedby");
            successMessage.remove();
        }
        const step = steps[index];
        const { heading, panel } = step;
        showStep(step);
        if (fromCorrectAnswer) {
            heading.before(successMessage);
            heading.setAttribute("aria-describedby", successMessage.id);
        }
        panel.querySelector(":scope > .guided-navigation")?.remove();
        const navigation = document.createElement("div");
        navigation.className = "guided-navigation";
        if (index > 0) {
            const previous = document.createElement("button");
            previous.className = "guided-action guided-action-secondary";
            previous.type = "button";
            previous.textContent = "Vorige";
            previous.onclick = () => revealStep(index - 1, true);
            navigation.append(previous);
        }
        const hasNext = index + 1 < steps.length;
        const question = panel.querySelector(":scope > .guided-question");
        const answered = index < furthestIndex || completed;
        const celebrate = (focusMessage) => {
            const message = document.createElement("p");
            message.className = "guided-celebration";
            message.tabIndex = -1;
            message.textContent = "🎉 Goed gedaan! Je hebt alle stappen afgerond. Daar mag je trots op zijn!";
            panel.append(message);
            if (focusMessage) message.focus();
        };
        const advance = (fromCorrectAnswer = false) => {
            if (hasNext) {
                if (index === furthestIndex) {
                    furthestIndex++;
                    saveProgress(steps[furthestIndex].heading);
                }
                revealStep(index + 1, true, fromCorrectAnswer, step);
            } else {
                navigation.querySelector(".guided-action:not(.guided-action-secondary)")?.remove();
                completed = true;
                updateAdditionalContent();
                saveProgress(heading, true);
                celebrate(true);
            }
        };
        if (question && !question.querySelector("form")) {
            setupQuestion(question, heading, answered, () => advance(true));
        }
        if ((!question || answered) && (hasNext || !completed)) {
            const next = document.createElement("button");
            next.className = "guided-action";
            next.type = "button";
            next.textContent = hasNext ? "Volgende" : "Afronden";
            navigation.append(next);
            next.onclick = () => advance();
        }
        panel.append(navigation);
        if (!hasNext && completed && !panel.querySelector(".guided-celebration")) celebrate(false);

        if (moveFocus) {
            heading.tabIndex = -1;
            heading.focus({ preventScroll: true });
            // A previous subject's step headings are hidden when that subject closes.
            const anchor = previousStep
                ? (previousStep.body.hidden ? previousStep.summary : previousStep.heading)
                : heading;
            anchor.scrollIntoView({ block: "start", behavior: "instant" });
        }
    }
    revealStep(restoredIndex, false);

    const restartControls = document.createElement("div");
    const restart = document.createElement("button");
    restart.className = "guided-action guided-action-secondary";
    restart.type = "button";
    restart.textContent = "Opnieuw beginnen";
    restartControls.append(restart);
    steps.at(-1).details.after(restartControls);

    const confirmation = document.createElement("dialog");
    confirmation.className = "guided-restart-dialog";
    confirmation.setAttribute("aria-labelledby", "guided-restart-title");
    const confirmationTitle = document.createElement("h2");
    confirmationTitle.id = "guided-restart-title";
    confirmationTitle.textContent = "Wil je opnieuw beginnen?";
    const explanation = document.createElement("p");
    explanation.textContent = "Je begint weer bij de eerste stap. Het werk dat je hebt gemaakt blijft bewaard.";
    const actions = document.createElement("div");
    actions.className = "guided-navigation";
    const cancel = document.createElement("button");
    cancel.type = "button";
    cancel.className = "guided-action guided-action-secondary";
    cancel.textContent = "Annuleren";
    cancel.autofocus = true;
    cancel.onclick = () => confirmation.close();
    const confirm = document.createElement("button");
    confirm.type = "button";
    confirm.className = "guided-action";
    confirm.textContent = "Opnieuw beginnen";
    actions.append(cancel, confirm);
    confirmation.append(confirmationTitle, explanation, actions);
    restartControls.append(confirmation);
    restart.onclick = () => confirmation.showModal();
    confirm.onclick = () => {
        confirmation.close();
        try {
            localStorage.removeItem(progressKey);
        } catch {
            // Restart in memory even if browser storage is unavailable.
        }
        furthestIndex = 0;
        completed = false;
        steps.forEach(({ heading, panel, details, summary, body }, index) => {
            const link = heading.querySelector(":scope > .guided-step-link");
            if (link) link.replaceWith(...link.childNodes);
            heading.hidden = true;
            panel.hidden = true;
            details.open = false;
            body.hidden = true;
            summary.setAttribute("aria-disabled", "true");
            panel.querySelectorAll(":scope > .guided-navigation, :scope > .guided-celebration")
                .forEach((element) => element.remove());
            if (originalQuestions[index]) {
                panel.querySelector(":scope > .guided-question")
                    .replaceWith(originalQuestions[index].cloneNode(true));
            }
        });
        updateAdditionalContent();
        revealStep(0, true);
    };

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
        if ((details === activeStep.details || details === steps[furthestIndex].details) && !details.open) {
            details.open = true;
            target.scrollIntoView();
        }
    }

    revealLinkedStep(location.hash);
    window.addEventListener("hashchange", () => revealLinkedStep(location.hash));
    instruction.closest("article")?.querySelector(".toc")?.addEventListener("click", (event) => {
        const link = event.target.closest('a[href^="#"]');
        if (!link) return;
        const subject = steps.find(({ summary }) => link.hash === `#${summary.firstElementChild.id}`);
        if (subject) {
            event.preventDefault();
            reviewSubject(subject.details);
        } else {
            revealLinkedStep(link.hash);
        }
    });
})();
