const repositoryFileInput = document.querySelector("#repository-file");
const repositoryPicker = document.querySelector("#repository-picker");
const repositoryPickerButton =
  repositoryPicker.querySelector(".file-picker-button");
const themeToggle = document.querySelector("#theme-toggle");
const themeColorMeta = document.querySelector('meta[name="theme-color"]');
const newCaseButton = document.querySelector("#new-case-button");
const caseSelection = document.querySelector("#case-selection");
const workflowStatus = document.querySelector("#workflow-status");
const partnerSelection = document.querySelector("#partner-selection");
const hubSelection = document.querySelector("#hub-selection");
const timeCalculatorDetails = document.querySelector(
  "#time-calculator-details",
);
const timeInputLabel = document.querySelector("#time-input-label");
const iataCodeField = document.querySelector("#iata-code-field");
const iataCodeInput = document.querySelector("#iata-code-input");
const identifierFields = document.querySelector(
  "#time-calculator-identifier-fields",
);
const flightNumberField = document.querySelector("#flight-number-field");
const manualBufferField = document.querySelector("#manual-buffer-field");
const hubBufferStatus = document.querySelector("#hub-buffer-status");
const hubBufferStatusText = document.querySelector("#hub-buffer-status-text");
const hubBufferStatusIcon = document.querySelector("#hub-buffer-status-icon");
const airportBufferFieldset = document.querySelector(
  "#airport-buffer-fieldset",
);
const airportBufferOptions = [
  ...document.querySelectorAll('input[name="airport-buffer-type"]'),
];
const flightNumberInput = document.querySelector("#flight-number");
const flightArrivalHour = document.querySelector("#flight-arrival-hour");
const flightArrivalMinute = document.querySelector("#flight-arrival-minute");
const applicableBuffer = document.querySelector("#applicable-buffer");
const journeyStartTime = document.querySelector("#journey-start-time");
const fwtExpiredTime = document.querySelector("#fwt-expired-time");
const stageField = document.querySelector("#stage-field");
const stageSelection = document.querySelector("#stage-selection");
const stageQuestions = document.querySelector("#stage-questions");
const agentNameInput = document.querySelector("#agent-name");
const journeyCodeInput = document.querySelector("#journey-code");
const referenceNumberInput = document.querySelector("#reference-number");
const copyStatus = document.querySelector("#copy-status");
const templateOutputs = new Map([
  ["PARTNER:SUBJECT", document.querySelector("#partner-subject")],
  ["PARTNER:BODY", document.querySelector("#partner-template")],
  ["TRANSCO:SUBJECT", document.querySelector("#transco-subject")],
  ["TRANSCO:BODY", document.querySelector("#transco-template")],
  ["RESOLUTION:RESOLUTION", document.querySelector("#resolution")],
]);
let loadedCases = [];
let loadedHubs = [];
let repositoryLoadError = "";
const questionAnswers = new Map();
const templatePlainText = new WeakMap();
let loadedPartners = [];

function setTheme(theme, persist = false) {
  const isDark = theme === "dark";
  document.documentElement.dataset.theme = isDark ? "dark" : "light";
  themeToggle.setAttribute("aria-pressed", String(isDark));
  themeToggle.setAttribute(
    "aria-label",
    `Switch to ${isDark ? "light" : "dark"} mode`,
  );
  themeToggle.textContent = isDark ? "Light mode" : "Dark mode";
  themeColorMeta.content = isDark ? "#111820" : "#f4f6f8";

  if (persist) {
    localStorage.setItem("macro-builder-theme", isDark ? "dark" : "light");
  }
}

setTheme(localStorage.getItem("macro-builder-theme") || "light");
themeToggle.addEventListener("click", () => {
  const nextTheme =
    document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  setTheme(nextTheme, true);
});

for (const button of document.querySelectorAll(".copy-button")) {
  const field = document.getElementById(button.dataset.copyTarget);
  button.addEventListener("click", async () => {
    const plainText = getCopyText(field);
    if (!plainText) {
      return;
    }

    let copiedWithFormatting = false;
    try {
      if (
        field.classList.contains("template-box-rich") &&
        navigator.clipboard?.write &&
        typeof ClipboardItem === "function"
      ) {
        const html = field.innerHTML;
        const item = new ClipboardItem({
          "text/html": new Blob([html], { type: "text/html" }),
          "text/plain": new Blob([plainText], { type: "text/plain" }),
        });
        try {
          await navigator.clipboard.write([item]);
          copiedWithFormatting = true;
        } catch (error) {
          console.error("Could not copy rich text to the clipboard.", error);
          await copyPlainText(plainText);
        }
      } else {
        await copyPlainText(plainText);
      }

      button.classList.add("is-copied");
      copyStatus.textContent = copiedWithFormatting
        ? `${button.getAttribute("aria-label")} copied with formatting.`
        : `${button.getAttribute("aria-label")} copied as plain text.`;
      window.setTimeout(() => button.classList.remove("is-copied"), 1200);
    } catch (error) {
      console.error("Could not copy the generated text.", error);
      copyStatus.textContent =
        "Could not copy the text. Select it and copy manually.";
    }
  });
}
refreshCopyButtons();

repositoryFileInput.addEventListener("change", async () => {
  const file = repositoryFileInput.files[0];
  if (!file) {
    return;
  }

  await loadRepository(file);
});

if (["http:", "https:"].includes(window.location.protocol)) {
  void loadDefaultRepository();
}

caseSelection.addEventListener("change", () => {
  updateStageField();
  renderStageQuestions();
  renderTemplates();
});
stageSelection.addEventListener("change", () => {
  renderStageQuestions();
  renderTemplates();
});
partnerSelection.addEventListener("change", () => {
  renderStageQuestions();
  renderTemplates();
});
newCaseButton.addEventListener("click", resetBuilder);
hubSelection.addEventListener("change", () => {
  iataCodeInput.value = "";
  applicableBuffer.value = "";
  for (const option of airportBufferOptions) {
    option.checked = false;
  }
  updateHubState();
});
iataCodeInput.addEventListener("input", () => {
  const normalizedIata = iataCodeInput.value
    .toUpperCase()
    .replace(/[^A-Z]/g, "")
    .slice(0, 3);
  if (iataCodeInput.value !== normalizedIata) {
    iataCodeInput.value = normalizedIata;
  }
  updateHubState();
});
for (const option of airportBufferOptions) {
  option.addEventListener("change", updateCalculatorAndTemplates);
}
for (const input of [
  flightArrivalHour,
  flightArrivalMinute,
  applicableBuffer,
]) {
  input.addEventListener("input", updateCalculatorAndTemplates);
}
flightNumberInput.addEventListener("input", renderTemplates);
agentNameInput.addEventListener("input", renderTemplates);
journeyCodeInput.addEventListener("input", renderTemplates);
referenceNumberInput.addEventListener("input", renderTemplates);

function resetBuilder() {
  caseSelection.value = "";
  partnerSelection.value = "";
  journeyCodeInput.value = "";
  referenceNumberInput.value = "";
  stageSelection.value = "";
  hubSelection.value = "";
  iataCodeInput.value = "";
  flightNumberInput.value = "";
  flightArrivalHour.value = "";
  flightArrivalMinute.value = "";
  applicableBuffer.value = "";
  for (const option of airportBufferOptions) {
    option.checked = false;
  }
  questionAnswers.clear();
  updateStageField();
  updateHubState();
  copyStatus.textContent = "";
  for (const button of document.querySelectorAll(".copy-button")) {
    button.classList.remove("is-copied");
  }
}

async function loadDefaultRepository() {
  setRepositoryStatus("loading");

  try {
    const repositoryUrl = new URL("Repository.xlsx", document.baseURI);
    repositoryUrl.searchParams.set("v", Date.now().toString());
    const response = await fetch(repositoryUrl);
    if (!response.ok) {
      throw new Error(
        `Could not load Repository.xlsx (${response.status} ${response.statusText}).`,
      );
    }

    const file = new File([await response.blob()], "Repository.xlsx");
    await loadRepository(file);
  } catch (error) {
    setRepositoryStatus("invalid");
    repositoryLoadError = `${error.message} Place Repository.xlsx beside index.html, or upload it manually.`;
    workflowStatus.textContent = repositoryLoadError;
    console.error("Could not automatically load the repository workbook.", error);
  }
}

async function loadRepository(file) {
  loadedCases = [];
  repositoryLoadError = "";
  questionAnswers.clear();
  renderTemplates();
  caseSelection.disabled = true;
  setCaseOptions([]);
  setPartnerOptions([]);
  loadedHubs = [];
  setHubOptions([]);
  setStageOptions([]);
  stageField.hidden = true;
  stageQuestions.replaceChildren();
  setRepositoryStatus("empty");

  try {
    const repository = await readRepository(file);
    loadedCases = repository.cases;
    loadedHubs = repository.hubs;
    loadedPartners = repository.partners;
    setCaseOptions(repository.cases);
    setPartnerOptions(repository.partners);
    setHubOptions(repository.hubs);
    caseSelection.disabled = repository.cases.length === 0;
    setRepositoryStatus("loaded");
  } catch (error) {
    setCaseOptions([]);
    setPartnerOptions([]);
    loadedHubs = [];
    setHubOptions([]);
    setStageOptions([]);
    stageField.hidden = true;
    stageQuestions.replaceChildren();
    caseSelection.disabled = true;
    loadedPartners = [];
    setRepositoryStatus("invalid");
    repositoryLoadError = error.message;
    workflowStatus.textContent = repositoryLoadError;
    console.error("Could not load the repository workbook.", error);
  }
}

function setRepositoryStatus(status) {
  repositoryPicker.classList.toggle("is-invalid", status === "invalid");
  repositoryPicker.classList.toggle("is-loaded", status === "loaded");
  repositoryPicker.classList.toggle("is-loading", status === "loading");
  repositoryPickerButton.textContent =
    status === "loaded"
      ? "Repository loaded!"
      : status === "invalid"
        ? "Invalid repository"
        : status === "loading"
          ? "Loading repository..."
          : "Upload repository";
}

function setCaseOptions(cases) {
  const placeholder = new Option("Choose a case", "", true, true);
  placeholder.disabled = true;
  caseSelection.replaceChildren(
    placeholder,
    ...cases.map(({ id, name }) => new Option(name, id)),
  );
  caseSelection.value = "";
}

function setPartnerOptions(partners) {
  const placeholder = new Option("Choose a Partner", "", true, true);
  placeholder.disabled = true;
  partnerSelection.replaceChildren(
    placeholder,
    ...partners.map(
      ({ id, name }) => new Option(name, id || name.toUpperCase()),
    ),
  );
  partnerSelection.value = "";
}

function setHubOptions(hubs) {
  const placeholder = new Option("Hub", "", true, true);
  placeholder.disabled = true;
  const hubTypes = new Map(
    hubs.map((hub) => [hub.type, hub]),
  );
  hubSelection.replaceChildren(
    placeholder,
    ...[...hubTypes.values()].map(({ type, text, buffer }) => {
      const option = new Option(text, type);
      option.dataset.buffer = String(buffer);
      return option;
    }),
  );
  hubSelection.value = "";
  hubSelection.disabled = hubs.length === 0;
  applicableBuffer.value = "";
  updateHubState();
}

function findMatchingHubIata() {
  const enteredIata = iataCodeInput.value.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(enteredIata)) {
    return null;
  }

  return (
    loadedHubs.find(({ iata }) => iata === enteredIata) || null
  );
}

function updateHubState() {
  const selectedHub = hubSelection.selectedOptions[0];
  const hasSelectedHub = Boolean(hubSelection.value);
  const isBufferRequired = selectedHub?.dataset.buffer === "true";
  const bufferNotRequired =
    hasSelectedHub && selectedHub?.dataset.buffer === "false";
  const isAirport = hubSelection.value.toUpperCase() === "AIRPORT";
  const timeLabel = isAirport ? "Flight arrival" : "Pick-up time";
  timeCalculatorDetails.hidden = !hasSelectedHub;
  timeInputLabel.textContent = timeLabel;
  flightArrivalHour.setAttribute("aria-label", `${timeLabel} hour`);
  flightArrivalMinute.setAttribute("aria-label", `${timeLabel} minute`);
  const enteredIata = iataCodeInput.value.trim().toUpperCase();
  const hasCompleteIata = /^[A-Z]{3}$/.test(enteredIata);
  const matchingHub = isBufferRequired && isAirport
    ? findMatchingHubIata()
    : null;
  const hasSameIataBuffer =
    matchingHub &&
    matchingHub.localBuffer === matchingHub.internationalBuffer;
  const hasDifferentIataBuffers =
    matchingHub &&
    matchingHub.localBuffer !== matchingHub.internationalBuffer;
  let statusText = "";
  let statusState = "";
  if (bufferNotRequired) {
    statusText =
      "HUB doesn't require buffer time; only the 45-minute FWT is expected.";
  } else if (isBufferRequired && isAirport) {
    if (!enteredIata) {
      statusText =
        "No IATA code selected, buffer times must be loaded manually";
    } else if (hasCompleteIata && hasSameIataBuffer) {
      statusText =
        "The Local/Schengen and International buffer times are the same for this IATA code.";
      statusState = "matched";
    } else if (hasCompleteIata && matchingHub) {
      statusText =
        "Matching IATA code found in the repository. Buffer times will be loaded from there.";
      statusState = "matched";
    } else if (hasCompleteIata) {
      statusText =
        "No matching IATA code found, buffer times must be loaded manually";
      statusState = "unmatched";
    }
  }

  const showAirportFields = isAirport && isBufferRequired;
  identifierFields.hidden = !showAirportFields;
  flightNumberField.hidden = !showAirportFields;
  iataCodeField.hidden = !showAirportFields;
  iataCodeInput.required = false;
  if (!showAirportFields) {
    iataCodeInput.value = "";
    flightNumberInput.value = "";
  }
  airportBufferFieldset.hidden =
    !isAirport || !isBufferRequired || !Boolean(hasDifferentIataBuffers);
  manualBufferField.hidden = bufferNotRequired || Boolean(matchingHub);
  hubBufferStatus.hidden = !statusText;
  hubBufferStatus.dataset.state = statusState;
  hubBufferStatusText.textContent = statusText;
  hubBufferStatusIcon.hidden = !statusState;
  if (hasSameIataBuffer) {
    for (const option of airportBufferOptions) {
      option.checked = false;
    }
  }
  updateCalculatorAndTemplates();
}

function getApplicableBufferMinutes() {
  const selectedHub = hubSelection.selectedOptions[0];
  if (selectedHub?.dataset.buffer === "false") {
    return 0;
  }

  const matchingHub = findMatchingHubIata();
  if (matchingHub) {
    if (matchingHub.localBuffer === matchingHub.internationalBuffer) {
      return matchingHub.localBuffer;
    }
    const category = airportBufferOptions.find(({ checked }) => checked)?.value;
    if (category === "LOCAL") {
      return matchingHub.localBuffer;
    }
    if (category === "INTERNATIONAL") {
      return matchingHub.internationalBuffer;
    }
    return null;
  }

  const bufferText = applicableBuffer.value.trim();
  if (!bufferText || !/^\d+$/.test(bufferText)) {
    return null;
  }
  const buffer = Number(bufferText);
  return Number.isSafeInteger(buffer) ? buffer : null;
}

function updateTimeCalculator() {
  const arrivalMinutes = getHubTimeMinutes();
  const buffer = getApplicableBufferMinutes();
  if (arrivalMinutes === null || buffer === null) {
    journeyStartTime.textContent = "--:--";
    fwtExpiredTime.textContent = "--:--";
    return;
  }

  if (
    !Number.isSafeInteger(buffer) ||
    buffer < 0
  ) {
    journeyStartTime.textContent = "--:--";
    fwtExpiredTime.textContent = "--:--";
    return;
  }

  const journeyStartMinutes = arrivalMinutes + buffer;
  journeyStartTime.textContent = formatClockTime(journeyStartMinutes);
  fwtExpiredTime.textContent = formatClockTime(journeyStartMinutes + 45);
}

function updateCalculatorAndTemplates() {
  updateTimeCalculator();
  renderTemplates();
}

function getHubTimeMinutes() {
  const hourText = flightArrivalHour.value.trim();
  const minuteText = flightArrivalMinute.value.trim();
  if (
    !/^\d{1,2}$/.test(hourText) ||
    !/^\d{1,2}$/.test(minuteText)
  ) {
    return null;
  }

  const hour = Number(hourText);
  const minute = Number(minuteText);
  if (hour > 23 || minute > 59) {
    return null;
  }

  return hour * 60 + minute;
}

function formatClockTime(totalMinutes) {
  const minutesInDay = 24 * 60;
  const normalizedMinutes =
    ((totalMinutes % minutesInDay) + minutesInDay) % minutesInDay;
  const hour = Math.floor(normalizedMinutes / 60);
  const minute = normalizedMinutes % 60;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function setStageOptions(stages) {
  const placeholder = new Option("Choose a stage", "", true, true);
  placeholder.disabled = true;
  stageSelection.replaceChildren(
    placeholder,
    ...stages.map(({ id, text }) => new Option(text, id)),
  );
  stageSelection.value = "";
}

function updateStageField() {
  const selectedCase = loadedCases.find(({ id }) => id === caseSelection.value);
  stageQuestions.replaceChildren();
  if (!selectedCase?.staged) {
    stageField.hidden = true;
    setStageOptions([]);
    return;
  }

  setStageOptions(selectedCase.stages);
  stageField.hidden = false;
}

/*
 * Old calculator implementations below this point have been consolidated
 * into updateTimeCalculator above.
 */
function renderStageQuestions() {
  const selectedCase = loadedCases.find(({ id }) => id === caseSelection.value);
  if (!selectedCase) {
    stageQuestions.replaceChildren();
    return;
  }

  const stageId = selectedCase.staged ? stageSelection.value.toUpperCase() : "";
  const partnerId = partnerSelection.value.trim().toUpperCase();
  const questions = selectedCase.questions.filter(
    ({ stageId: questionStageId }) =>
      !selectedCase.staged || !questionStageId || questionStageId === stageId,
  );
  let questionElements = [];
  let isStable = false;
  for (let pass = 0; pass <= questions.length; pass += 1) {
    const conditionGroupValues = getConditionGroupValues(
      selectedCase,
      stageId,
    );
    const result = buildStageQuestionElements(
      selectedCase,
      questions,
      conditionGroupValues,
      partnerId,
    );
    questionElements = result.elements;
    if (!result.answersChanged) {
      isStable = true;
      break;
    }
  }

  if (!isStable) {
    workflowStatus.textContent =
      "Question visibility conditions contain a circular dependency.";
    stageQuestions.replaceChildren();
    return;
  }

  stageQuestions.replaceChildren(...questionElements);
}

function buildStageQuestionElements(
  selectedCase,
  questions,
  conditionGroupValues,
  partnerId,
) {
  const questionElements = [];
  const visibleQuestionIds = new Set();
  const questionDepths = new Map();
  const selectionGroupStates = new Map();
  let answersChanged = false;
  let activeSection = null;
  for (const question of questions) {
    const answerKey = `${selectedCase.id}:${question.id}`;
    const parentMatches =
      !question.parentId ||
      (visibleQuestionIds.has(question.parentId) &&
        questionAnswers.get(`${selectedCase.id}:${question.parentId}`) ===
          question.parentValue);
    const groupMatches =
      !question.visibilityConditionGroup ||
      getConditionGroupValue(
        conditionGroupValues,
        question.stageId,
        question.visibilityConditionGroup,
      ) === question.visibilityConditionValue;
    const partnerMatches =
      !question.partnerId || question.partnerId === partnerId;
    if (!parentMatches || !groupMatches || !partnerMatches) {
      if (questionAnswers.delete(answerKey)) {
        answersChanged = true;
      }
      continue;
    }
    visibleQuestionIds.add(question.id);
    const depth = question.parentId
      ? questionDepths.get(question.parentId) + 1
      : 0;
    questionDepths.set(question.id, depth);

    if (question.section && question.section !== activeSection) {
      const sectionDivider = document.createElement("div");
      sectionDivider.className = "stage-question-section";
      const sectionLabel = document.createElement("span");
      sectionLabel.textContent =
        question.section === "PARTNER" ? "Partner's side" : "Transco's side";
      sectionDivider.append(sectionLabel);
      questionElements.push(sectionDivider);
    }
    activeSection = question.section;

    const questionRow = document.createElement("div");
    questionRow.className = "stage-question";
    questionRow.style.setProperty("--question-indent", `${depth * 16}px`);

    if (question.type === "TEXT") {
      if (questionAnswers.get(answerKey) !== false) {
        questionAnswers.set(answerKey, false);
        answersChanged = true;
      }
      const text = document.createElement("span");
      text.className = "stage-question-prompt";
      text.textContent = question.text;
      questionRow.append(text);
    } else if (question.type === "INPUT") {
      const input = document.createElement("input");
      input.className = "stage-question-text-input";
      input.type = "text";
      input.name = `question-${question.id}`;
      input.placeholder = question.text;
      input.setAttribute("aria-label", question.text);
      if (!questionAnswers.has(answerKey)) {
        questionAnswers.set(answerKey, "");
        answersChanged = true;
      }
      input.value = questionAnswers.get(answerKey);
      input.addEventListener("input", () => {
        questionAnswers.set(answerKey, input.value);
        renderTemplates();
      });
      questionRow.append(input);
    } else if (["SELECTION", "EXSELECTION"].includes(question.type)) {
      const label = document.createElement("label");
      label.className = "stage-selection-option";
      const input = document.createElement("input");
      input.className = "stage-selection-checkbox";
      input.type = "checkbox";
      input.name = `question-${question.id}`;
      input.value = "TRUE";
      if (!questionAnswers.has(answerKey)) {
        questionAnswers.set(answerKey, false);
        answersChanged = true;
      }
      input.checked = questionAnswers.get(answerKey);
      input.addEventListener("change", () => {
        questionAnswers.set(answerKey, input.checked);
        if (input.checked && question.type === "EXSELECTION") {
          for (const peer of selectedCase.questions) {
            if (
              peer.stageId === question.stageId &&
              peer.selectionId === question.selectionId &&
              peer.type === "EXSELECTION" &&
              peer.id !== question.id
            ) {
              questionAnswers.set(`${selectedCase.id}:${peer.id}`, false);
            }
          }
        }
        renderStageQuestions();
        renderTemplates();
        stageQuestions.querySelector(`input[name="${input.name}"]`)?.focus();
      });
      const text = document.createElement("span");
      text.textContent = question.text;
      label.append(input, text);
      questionRow.setAttribute("role", "group");
      questionRow.setAttribute("aria-label", question.text);
      questionRow.append(label);

      const groupKey = `${question.stageId || ""}:${question.selectionId}`;
      const groupState = selectionGroupStates.get(groupKey) || {
        hasSelected: false,
        lastElement: null,
        depth,
      };
      if (input.checked) {
        groupState.hasSelected = true;
      }
      groupState.lastElement = questionRow;
      groupState.depth = depth;
      selectionGroupStates.set(groupKey, groupState);
    } else {
      questionRow.setAttribute("role", "group");
      const prompt = document.createElement("span");
      prompt.className = "stage-question-prompt";
      prompt.id = `question-prompt-${selectedCase.id}-${question.id}`;
      prompt.textContent = question.text;
      questionRow.setAttribute("aria-labelledby", prompt.id);

      const options = document.createElement("div");
      options.className = "stage-question-options";
      const label = document.createElement("label");
      label.className = "stage-question-option";
      const input = document.createElement("input");
      input.type = "checkbox";
      input.name = `question-${question.id}`;
      input.value = "TRUE";
      if (!questionAnswers.has(answerKey)) {
        questionAnswers.set(answerKey, false);
        answersChanged = true;
      }
      input.checked = questionAnswers.get(answerKey);
      input.addEventListener("change", () => {
        questionAnswers.set(answerKey, input.checked);
        renderStageQuestions();
        renderTemplates();
        stageQuestions.querySelector(`input[name="${input.name}"]`)?.focus();
      });
      const text = document.createElement("span");
      text.textContent = "Yes";
      label.append(text, input);
      options.append(label);
      questionRow.append(prompt, options);
    }

    questionElements.push(questionRow);
  }

  const invalidSelectionGroups = [...selectionGroupStates.values()]
    .filter(({ hasSelected }) => !hasSelected)
    .sort(
      (left, right) =>
        questionElements.indexOf(right.lastElement) -
        questionElements.indexOf(left.lastElement),
    );
  for (const group of invalidSelectionGroups) {
    const warning = document.createElement("p");
    warning.className = "stage-selection-warning";
    warning.setAttribute("role", "status");
    warning.textContent = "Select at least one option.";
    warning.style.setProperty("--question-indent", `${group.depth * 16}px`);
    const lastOptionIndex = questionElements.indexOf(group.lastElement);
    questionElements.splice(lastOptionIndex + 1, 0, warning);
  }

  return { elements: questionElements, answersChanged };
}

function getConditionGroupKey(stageId, groupId) {
  return `${stageId || ""}:${groupId.toUpperCase()}`;
}

function getConditionGroupValue(conditionGroupValues, stageId, groupId) {
  const stageKey = getConditionGroupKey(stageId, groupId);
  if (conditionGroupValues.has(stageKey)) {
    return conditionGroupValues.get(stageKey);
  }
  if (stageId) {
    return conditionGroupValues.get(getConditionGroupKey(null, groupId));
  }
  return undefined;
}

function getConditionGroupValues(selectedCase, stageId) {
  const groups = new Map();
  for (const question of selectedCase.questions) {
    if (
      (question.stageId && question.stageId !== stageId) ||
      !question.conditionGroup ||
      question.conditionQuestionValue === null
    ) {
      continue;
    }

    const groupKey = getConditionGroupKey(
      question.stageId,
      question.conditionGroup,
    );
    const members = groups.get(groupKey) || [];
    members.push(question);
    groups.set(groupKey, members);
  }

  const values = new Map();
  for (const [groupKey, members] of groups) {
    const answersAvailable = members.every((question) =>
      questionAnswers.has(`${selectedCase.id}:${question.id}`),
    );
    values.set(
      groupKey,
      answersAvailable
        ? members.every(
            (question) =>
              questionAnswers.get(`${selectedCase.id}:${question.id}`) ===
              question.conditionQuestionValue,
          )
        : null,
    );
  }

  return values;
}

function renderTemplates() {
  for (const output of templateOutputs.values()) {
    setTemplateOutput(output, "");
  }
  refreshCopyButtons();
  workflowStatus.textContent = repositoryLoadError;

  const selectedCase = loadedCases.find(({ id }) => id === caseSelection.value);
  if (!selectedCase) {
    return;
  }

  const stageId = selectedCase.staged ? stageSelection.value.toUpperCase() : "";
  if (selectedCase.staged && !stageId) {
    return;
  }
  if (stageQuestions.querySelector(".stage-selection-warning")) {
    workflowStatus.textContent = [
      repositoryLoadError,
      "Select at least one option in each selection group to populate the templates.",
    ]
      .filter(Boolean)
      .join(" ");
    return;
  }

  const snippets = selectedCase.snippets.filter(
    (snippet) =>
      !selectedCase.staged || !snippet.stageId || snippet.stageId === stageId,
  );
  const conditionGroupValues = getConditionGroupValues(
    selectedCase,
    stageId,
  );
  const isHideQuestionTrue = (questionId) => {
    const question = selectedCase.questions.find(
      ({ id }) => id === questionId,
    );
    return (
      Boolean(question) &&
      (!question.stageId || question.stageId === stageId) &&
      questionAnswers.get(`${selectedCase.id}:${questionId}`) === true
    );
  };
  const hidePartnerOutputs = isHideQuestionTrue(
    selectedCase.partnerHideIfTrue,
  );
  const hideTranscoOutputs = isHideQuestionTrue(
    selectedCase.transcoHideIfTrue,
  );
  const activeSnippets = snippets.filter((snippet) => {
    if (
      snippet.partnerId &&
      snippet.partnerId !== partnerSelection.value.trim().toUpperCase()
    ) {
      return false;
    }

    if (
      (snippet.recipient === "PARTNER" && hidePartnerOutputs) ||
      (snippet.recipient === "TRANSCO" && hideTranscoOutputs)
    ) {
      return false;
    }

    if (snippet.parentId) {
      const answerKey = `${selectedCase.id}:${snippet.parentId}`;
      if (
        !questionAnswers.has(answerKey) ||
        questionAnswers.get(answerKey) !== snippet.parentValue
      ) {
        return false;
      }
    }

    if (snippet.conditionGroup) {
      const groupValue = getConditionGroupValue(
        conditionGroupValues,
        stageId,
        snippet.conditionGroup,
      );
      const conditionMatches =
        snippet.conditionMode === "NOT_TRUE"
          ? groupValue !== true
          : groupValue === snippet.conditionValue;
      if (!conditionMatches) {
        return false;
      }
    }

    return true;
  });
  const errors = [];
  const orderSlots = new Map();
  for (const snippet of activeSnippets) {
    const targetKey = `${snippet.recipient}:${snippet.template}`;
    const orderKey = `${targetKey}:${snippet.order}`;
    const previousSnippet = orderSlots.get(orderKey);
    if (previousSnippet) {
      errors.push(
        `Snippets "${previousSnippet.id}" and "${snippet.id}" both match order ${snippet.order} for ${snippet.recipient} ${snippet.template}.`,
      );
    } else {
      orderSlots.set(orderKey, snippet);
    }
  }

  const outputParts = new Map(
    [...templateOutputs.keys()].map((key) => [key, []]),
  );
  for (const snippet of activeSnippets) {
    const targetKey = `${snippet.recipient}:${snippet.template}`;
    const text = resolveSnippetText(snippet, selectedCase, errors);
    outputParts.get(targetKey).push({ order: snippet.order, text });
  }

  for (const [targetKey, parts] of outputParts) {
    parts.sort((left, right) => left.order - right.order);
    const separator =
      targetKey.endsWith(":SUBJECT") || targetKey === "RESOLUTION:RESOLUTION"
        ? " "
        : "\n\n";
    const text = parts
      .map(({ text }) => text.trim())
      .filter(Boolean)
      .join(separator);
    setTemplateOutput(templateOutputs.get(targetKey), text);
  }

  if (errors.length > 0) {
    for (const output of templateOutputs.values()) {
      setTemplateOutput(output, "");
    }
    workflowStatus.textContent = [
      repositoryLoadError,
      ...new Set(errors),
    ]
      .filter(Boolean)
      .join("\n");
  }

  refreshCopyButtons();
}

function setTemplateOutput(output, text) {
  if (output instanceof HTMLInputElement || output instanceof HTMLTextAreaElement) {
    output.value = text;
    return;
  }

  const { html, plainText } = renderRichText(text);
  output.innerHTML = html;
  templatePlainText.set(output, plainText);
}

function renderRichText(markdown) {
  const lines = markdown.replace(/\r\n?/g, "\n").split("\n");
  const blocks = [];
  let paragraph = [];

  const flushParagraph = () => {
    if (paragraph.length === 0) {
      return;
    }

    const content = paragraph
      .map(renderInlineFormatting)
      .join("<br>");
    blocks.push(
      `<p style="margin: 0 0 0.75em;">${content}</p>`,
    );
    paragraph = [];
  };

  for (let index = 0; index < lines.length;) {
    if (!lines[index].trim()) {
      flushParagraph();
      index += 1;
      continue;
    }

    if (parseBulletLine(lines[index])) {
      flushParagraph();
      const list = readBulletList(lines, index);
      blocks.push(renderBulletList(list.items));
      index = list.nextIndex;
      continue;
    }

    paragraph.push(lines[index]);
    index += 1;
  }
  flushParagraph();

  return {
    html: blocks.join(""),
    plainText: renderPlainText(markdown),
  };
}

function renderInlineFormatting(text) {
  return escapeHtml(text)
    .replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*\n]+)\*/g, "<strong>$1</strong>")
    .replace(/(^|[\s([{])_([^_\n]+)_(?=$|[\s)\]},.!?:;])/g, "$1<em>$2</em>");
}

function escapeHtml(text) {
  return text.replace(/[&<>"']/g, (character) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character];
  });
}

function parseBulletLine(line) {
  const match = /^\s*(-+)\s*(.*)$/.exec(line);
  if (!match) {
    return null;
  }

  return {
    depth: match[1].length - 1,
    text: match[2],
  };
}

function readBulletList(lines, startIndex) {
  const items = [];
  const levels = [];
  let index = startIndex;

  while (index < lines.length) {
    const bullet = parseBulletLine(lines[index]);
    if (!bullet) {
      break;
    }

    const depth = Math.min(bullet.depth, levels.length);
    levels.length = depth;
    const item = { text: bullet.text, children: [] };
    if (depth === 0) {
      items.push(item);
    } else {
      levels[depth - 1].children.push(item);
    }
    levels[depth] = item;
    index += 1;
  }

  return { items, nextIndex: index };
}

function renderBulletList(items) {
  const renderedItems = items
    .map(({ text, children }) => {
      const nestedList = children.length
        ? renderBulletList(children)
        : "";
      return `<li style="margin: 0 0 0.25em;">${renderInlineFormatting(text)}${nestedList}</li>`;
    })
    .join("");

  return `<ul style="margin: 0.35em 0 0.75em; padding-left: 1.5em;">${renderedItems}</ul>`;
}

function renderPlainText(markdown) {
  return markdown
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => {
      const bullet = parseBulletLine(line);
      const content = line.replace(/^\s*-+\s*/, "");
      const text = content.replace(/\*\*([^*\n]+)\*\*/g, "$1")
        .replace(/\*([^*\n]+)\*/g, "$1")
        .replace(/(^|[\s([{])_([^_\n]+)_(?=$|[\s)\]},.!?:;])/g, "$1$2");
      return bullet
        ? `${"  ".repeat(Math.min(bullet.depth, 6))}• ${text}`
        : text;
    })
    .join("\n");
}

function getCopyText(field) {
  if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) {
    return field.value;
  }

  return templatePlainText.get(field) || "";
}

function refreshCopyButtons() {
  for (const button of document.querySelectorAll(".copy-button")) {
    const field = document.getElementById(button.dataset.copyTarget);
    button.disabled = !getCopyText(field);
  }
}

async function copyPlainText(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }

  const temporaryField = document.createElement("textarea");
  temporaryField.value = text;
  temporaryField.setAttribute("readonly", "");
  temporaryField.style.position = "fixed";
  temporaryField.style.opacity = "0";
  document.body.append(temporaryField);
  temporaryField.select();

  let copied;
  try {
    copied = document.execCommand("copy");
  } finally {
    temporaryField.remove();
  }

  if (!copied) {
    throw new Error("Clipboard access is unavailable.");
  }
}

function resolveSnippetText(snippet, selectedCase, errors) {
  const journeyStartValue = journeyStartTime.textContent.trim();
  const fwtExpiredValue = fwtExpiredTime.textContent.trim();
  const arrivalAtHubMinutes = getHubTimeMinutes();
  const arrivalAtHubValue =
    arrivalAtHubMinutes === null
      ? ""
      : formatClockTime(arrivalAtHubMinutes);
  const fieldValues = new Map([
    ["AGENT NAME", agentNameInput.value.trim()],
    ["JOURNEY CODE", journeyCodeInput.value.trim()],
    ["REFERENCE NUMBER", referenceNumberInput.value.trim()],
    ["FLIGHT NUMBER", flightNumberInput.value.trim()],
    ["ARRIVAL AT HUB", arrivalAtHubValue],
    ["BT END", journeyStartValue === "--:--" ? "" : journeyStartValue],
    ["FWT END", fwtExpiredValue === "--:--" ? "" : fwtExpiredValue],
  ]);
  const missingValueMessages = new Map([
    ["AGENT NAME", "Agent name is missing."],
    ["JOURNEY CODE", "Journey code is missing."],
    ["REFERENCE NUMBER", "Reference number is missing."],
    ["FLIGHT NUMBER", "Flight number is missing."],
    ["ARRIVAL AT HUB", "Arrival at hub -or- pick-up time is missing."],
    [
      "BT END",
      "Can't calculate buffer time expiration, please load flight arrival.",
    ],
    [
      "FWT END",
      "Can't calculate free waiting time expiration, please load flight arrival.",
    ],
  ]);

  return snippet.text.replace(/\{\{([^{}]+)\}\}/g, (placeholder, token) => {
    const name = token.trim();
    const normalizedName = name.toUpperCase();
    if (fieldValues.has(normalizedName)) {
      const value = fieldValues.get(normalizedName);
      if (!value) {
        errors.push(missingValueMessages.get(normalizedName));
        return placeholder;
      }
      return value;
    }

    const question = selectedCase.questions.find(
      ({ id }) => id.toUpperCase() === normalizedName,
    );
    if (question?.type === "INPUT") {
      const answer = questionAnswers.get(`${selectedCase.id}:${question.id}`);
      if (typeof answer !== "string" || !answer.trim()) {
        errors.push("Input required from user to populate template.");
        return placeholder;
      }
      return answer.trim();
    }

    errors.push(
      `Placeholder ${name} is not supported.`,
    );
    return placeholder;
  });
}

async function readRepository(file) {
  if (!file.name.toLowerCase().endsWith(".xlsx")) {
    throw new Error("Please choose an .xlsx repository workbook.");
  }

  const entries = await readZipEntries(await file.arrayBuffer());
  const workbookXml = parseXml(await readZipText(entries, "xl/workbook.xml"));
  const relationshipsXml = parseXml(
    await readZipText(entries, "xl/_rels/workbook.xml.rels"),
  );
  const sharedStrings = entries.has("xl/sharedStrings.xml")
    ? parseSharedStrings(
        parseXml(await readZipText(entries, "xl/sharedStrings.xml")),
      )
    : [];
  const relationships = new Map(
    [...relationshipsXml.getElementsByTagNameNS("*", "Relationship")].map(
      (relationship) => [
        relationship.getAttribute("Id"),
        relationship.getAttribute("Target"),
      ],
    ),
  );
  const sheets = [
    ...workbookXml.getElementsByTagNameNS("*", "sheet"),
  ].map((sheet) => {
    const name = sheet.getAttribute("name").trim();
    const relationshipId = sheet.getAttributeNS(
      "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
      "id",
    );
    const target = relationships.get(relationshipId);

    if (!target) {
      throw new Error(`The "${name}" worksheet could not be located.`);
    }

    return { name, path: resolveWorkbookPath(target) };
  });
  const caseSheets = sheets.filter(({ name }) => /^CASE_/i.test(name));

  if (caseSheets.length === 0) {
    throw new Error(
      'No case worksheets were found. Name case sheets with the "CASE_" prefix, for example "CASE_DNS".',
    );
  }

  const partnersSheet = sheets.find(
    ({ name }) => name.toUpperCase() === "PARTNERS",
  );
  if (!partnersSheet) {
    throw new Error('The repository does not contain a "PARTNERS" worksheet.');
  }
  const partnersXml = parseXml(
    await readZipText(entries, partnersSheet.path),
  );
  const partners = readPartners(
    partnersXml,
    sharedStrings,
    partnersSheet.name,
  );
  const partnerIds = new Set(
    partners.map(({ id }) => id).filter(Boolean),
  );

  const hubsSheet = sheets.find(({ name }) => name.toUpperCase() === "HUBS");
  if (!hubsSheet) {
    throw new Error('The repository does not contain a "HUBS" worksheet.');
  }
  const hubsXml = parseXml(await readZipText(entries, hubsSheet.path));
  const hubs = readHubs(hubsXml, sharedStrings, hubsSheet.name);

  const cases = [];
  const ids = new Set();
  for (const sheet of caseSheets) {
    const id = sheet.name.slice("CASE_".length).toUpperCase();
    if (!/^[A-Z][A-Z0-9_]*$/.test(id)) {
      throw new Error(
        `Worksheet "${sheet.name}" has an invalid case ID. Use letters, numbers, and underscores after "CASE_".`,
      );
    }
    if (ids.has(id)) {
      throw new Error(`The case ID "${id}" appears in more than one worksheet.`);
    }

    const worksheetXml = parseXml(await readZipText(entries, sheet.path));
    const caseData = readCaseDefinition(
      worksheetXml,
      sharedStrings,
      sheet.name,
      partnerIds,
    );
    ids.add(id);
    cases.push({ id, ...caseData });
  }

  return { cases, partners, hubs };
}

function readCaseDefinition(
  worksheetXml,
  sharedStrings,
  sheetName,
  partnerIds,
) {
  const rows = [
    ...worksheetXml.getElementsByTagNameNS("*", "sheetData")[0]?.getElementsByTagNameNS("*", "row") ||
      [],
  ];
  const nameHeader = findUniqueHeader(rows, sharedStrings, "CASE_NAME", sheetName);
  const stagedHeader = findUniqueHeader(
    rows,
    sharedStrings,
    "CASE_STAGED",
    sheetName,
  );
  const partnerHideHeader = findOptionalUniqueHeader(
    rows,
    sharedStrings,
    "PARTNER_HIDE_IF_TRUE",
    sheetName,
  );
  const transcoHideHeader = findOptionalUniqueHeader(
    rows,
    sharedStrings,
    "TRANSCO_HIDE_IF_TRUE",
    sheetName,
  );
  const snippetHeaderRows = new Set(
    findHeaderLocations(rows, sharedStrings, "SNIPPET_ID").map(
      ({ row }) => row,
    ),
  );
  if (stagedHeader.row !== nameHeader.row) {
    throw new Error(
      `Worksheet "${sheetName}" must place CASE_NAME and CASE_STAGED in the same metadata row.`,
    );
  }
  for (const header of [partnerHideHeader, transcoHideHeader].filter(Boolean)) {
    if (header.row !== nameHeader.row && !snippetHeaderRows.has(header.row)) {
      throw new Error(
        `Worksheet "${sheetName}" must place PARTNER_HIDE_IF_TRUE and TRANSCO_HIDE_IF_TRUE in the metadata row or the SNIPPET_ID header row.`,
      );
    }
  }

  const name = requireSingleValue(
    readColumnValues(rows, nameHeader, sharedStrings),
    sheetName,
    "CASE_NAME",
  );
  const stagedValue = requireSingleValue(
    readColumnValues(rows, stagedHeader, sharedStrings),
    sheetName,
    "CASE_STAGED",
  );
  const staged = parseBooleanFlag(stagedValue, sheetName, "CASE_STAGED");
  const partnerHideIfTrue = partnerHideHeader
    ? readOptionalSingleValue(
        readColumnValues(rows, partnerHideHeader, sharedStrings),
        sheetName,
        "PARTNER_HIDE_IF_TRUE",
      ).toUpperCase()
    : "";
  const transcoHideIfTrue = transcoHideHeader
    ? readOptionalSingleValue(
        readColumnValues(rows, transcoHideHeader, sharedStrings),
        sheetName,
        "TRANSCO_HIDE_IF_TRUE",
      ).toUpperCase()
    : "";
  const stages = staged ? readStages(rows, sharedStrings, sheetName) : [];
  const questions = readQuestions(
    rows,
    sharedStrings,
    sheetName,
    stages,
    partnerIds,
  );
  validateHideIfTrueQuestion(
    partnerHideIfTrue,
    "PARTNER_HIDE_IF_TRUE",
    questions,
    sheetName,
  );
  validateHideIfTrueQuestion(
    transcoHideIfTrue,
    "TRANSCO_HIDE_IF_TRUE",
    questions,
    sheetName,
  );
  const snippets = readSnippets(
    rows,
    sharedStrings,
    sheetName,
    staged,
    stages,
    questions,
    partnerIds,
  );

  return {
    name,
    staged,
    stages,
    questions,
    partnerHideIfTrue,
    transcoHideIfTrue,
    snippets,
  };
}

function validateHideIfTrueQuestion(questionId, header, questions, sheetName) {
  if (!questionId) {
    return;
  }

  const question = questions.find(({ id }) => id === questionId);
  if (!question) {
    throw new Error(
      `Worksheet "${sheetName}" references missing QUESTION_ID "${questionId}" in ${header}.`,
    );
  }
  if (!["YESNO", "SELECTION", "EXSELECTION"].includes(question.type)) {
    throw new Error(
      `QUESTION_ID "${questionId}" in ${header} must reference a YESNO, SELECTION, or EXSELECTION question.`,
    );
  }
}

function readPartners(worksheetXml, sharedStrings, sheetName) {
  const rows = [
    ...worksheetXml.getElementsByTagNameNS("*", "sheetData")[0]?.getElementsByTagNameNS("*", "row") ||
      [],
  ];
  const nameHeader = findUniqueHeader(
    rows,
    sharedStrings,
    "PARTNER_NAME",
    sheetName,
  );
  const idHeader = findOptionalUniqueHeader(
    rows,
    sharedStrings,
    "PARTNER_ID",
    sheetName,
  );
  if (idHeader && idHeader.row !== nameHeader.row) {
    throw new Error(
      `Worksheet "${sheetName}" must place PARTNER_NAME and PARTNER_ID in the same header row.`,
    );
  }

  const partnersByRow = new Map();
  for (const row of rows) {
    for (const cell of row.getElementsByTagNameNS("*", "c")) {
      const reference = cell.getAttribute("r");
      const rowIndex = rowIndexFromReference(reference);
      if (rowIndex <= nameHeader.row) {
        continue;
      }

      const column = columnIndexFromReference(reference);
      if (column !== nameHeader.column && column !== idHeader?.column) {
        continue;
      }

      const partner = partnersByRow.get(rowIndex) || {};
      const value = readCellValue(cell, sharedStrings).trim();
      if (column === nameHeader.column) {
        partner.name = value;
      } else {
        partner.id = value.toUpperCase();
      }
      partnersByRow.set(rowIndex, partner);
    }
  }

  const partners = [...partnersByRow]
    .sort(([left], [right]) => left - right)
    .map(([, partner]) => partner)
    .filter(({ name, id }) => name || id);
  if (partners.length === 0 || partners.some(({ name }) => !name)) {
    throw new Error(
      `Worksheet "${sheetName}" must contain a partner name for each row below PARTNER_NAME.`,
    );
  }

  const seenNames = new Set();
  const seenIds = new Set();
  for (const { name, id } of partners) {
    const normalizedName = name.toLocaleLowerCase();
    if (seenNames.has(normalizedName)) {
      throw new Error(
        `Partner "${name}" appears more than once on the "${sheetName}" worksheet.`,
      );
    }
    seenNames.add(normalizedName);
    if (id) {
      if (!/^[A-Z][A-Z0-9_]*$/.test(id)) {
        throw new Error(
          `Partner ID "${id}" on the "${sheetName}" worksheet must start with a letter and contain only letters, numbers, and underscores.`,
        );
      }
      if (seenIds.has(id)) {
        throw new Error(
          `Partner ID "${id}" appears more than once on the "${sheetName}" worksheet.`,
        );
      }
      seenIds.add(id);
    }
  }

  return partners;
}

function readHubs(worksheetXml, sharedStrings, sheetName) {
  const rows = [
    ...worksheetXml.getElementsByTagNameNS("*", "sheetData")[0]?.getElementsByTagNameNS("*", "row") ||
      [],
  ];
  const typeHeader = findUniqueHeader(rows, sharedStrings, "HUB_TYPE", sheetName);
  const textHeader = findUniqueHeader(rows, sharedStrings, "HUB_TEXT", sheetName);
  const bufferHeader = findUniqueHeaderFromAliases(
    rows,
    sharedStrings,
    ["HUB_BUFFER", "HUB_BUFFER TIME"],
    sheetName,
  );
  const iataHeader = findUniqueHeader(rows, sharedStrings, "HUB_IATA", sheetName);
  const localHeader = findUniqueHeader(rows, sharedStrings, "HUB_LOCAL", sheetName);
  const internationalHeader = findUniqueHeader(
    rows,
    sharedStrings,
    "HUB_INTER",
    sheetName,
  );
  const headers = [
    typeHeader,
    textHeader,
    bufferHeader,
    iataHeader,
    localHeader,
    internationalHeader,
  ];
  if (
    headers.some(({ row }) => row !== typeHeader.row)
  ) {
    throw new Error(
      `Worksheet "${sheetName}" must place HUB_TYPE, HUB_TEXT, ${bufferHeader.name}, HUB_IATA, HUB_LOCAL, and HUB_INTER in the same header row.`,
    );
  }

  const columns = new Map([
    [typeHeader.column, "type"],
    [textHeader.column, "text"],
    [bufferHeader.column, "buffer"],
    [iataHeader.column, "iata"],
    [localHeader.column, "localBuffer"],
    [internationalHeader.column, "internationalBuffer"],
  ]);
  const hubRows = new Map();
  for (const row of rows) {
    for (const cell of row.getElementsByTagNameNS("*", "c")) {
      const rowIndex = rowIndexFromReference(cell.getAttribute("r"));
      if (rowIndex <= typeHeader.row) {
        continue;
      }

      const field = columns.get(
        columnIndexFromReference(cell.getAttribute("r")),
      );
      if (!field) {
        continue;
      }

      const hub = hubRows.get(rowIndex) || {};
      hub[field] = readCellValue(cell, sharedStrings).trim();
      hubRows.set(rowIndex, hub);
    }
  }

  const hubs = [];
  const typeDetails = new Map();
  const iatas = new Set();
  let previousHub = null;
  for (const [rowIndex, row] of [...hubRows].sort(
    ([left], [right]) => left - right,
  )) {
    if (
      ![
        row.type,
        row.text,
        row.buffer,
        row.iata,
        row.localBuffer,
        row.internationalBuffer,
      ].some(Boolean)
    ) {
      continue;
    }

    const type = (row.type || previousHub?.type || "").toUpperCase();
    const existingDetails = typeDetails.get(type);
    const text = row.text || existingDetails?.text || "";
    const bufferText =
      row.buffer || existingDetails?.bufferText || "";
    if (!type || !text || !bufferText) {
      throw new Error(
        `Worksheet "${sheetName}" must provide HUB_TYPE, HUB_TEXT, and ${bufferHeader.name} on hub row ${rowIndex}.`,
      );
    }

    const buffer = parseBooleanFlag(
      bufferText,
      sheetName,
      bufferHeader.name,
    );
    if (
      existingDetails &&
      (existingDetails.text !== text || existingDetails.buffer !== buffer)
    ) {
      throw new Error(
        `Rows for HUB_TYPE "${type}" must use the same HUB_TEXT and ${bufferHeader.name}.`,
      );
    }
    typeDetails.set(type, { text, buffer, bufferText });
    previousHub = { type };

    const iata = (row.iata || "").toUpperCase();
    if (!iata && (row.localBuffer || row.internationalBuffer)) {
      throw new Error(
        `Worksheet "${sheetName}" must provide HUB_IATA when HUB_LOCAL or HUB_INTER is set on row ${rowIndex}.`,
      );
    }

    let localBuffer = null;
    let internationalBuffer = null;
    if (iata) {
      if (!row.localBuffer || !row.internationalBuffer) {
        throw new Error(
          `Worksheet "${sheetName}" must provide HUB_LOCAL and HUB_INTER for IATA code "${iata}" on row ${rowIndex}.`,
        );
      }
      localBuffer = parseHubBuffer(
        row.localBuffer,
        sheetName,
        "HUB_LOCAL",
        rowIndex,
      );
      internationalBuffer = parseHubBuffer(
        row.internationalBuffer,
        sheetName,
        "HUB_INTER",
        rowIndex,
      );
      if (iatas.has(iata)) {
        throw new Error(
          `IATA code "${iata}" appears more than once on the "${sheetName}" worksheet.`,
        );
      }
      iatas.add(iata);
    }

    hubs.push({ type, text, buffer, iata, localBuffer, internationalBuffer });
  }

  if (hubs.length === 0) {
    throw new Error(
      `Worksheet "${sheetName}" must contain at least one hub below its headers.`,
    );
  }

  return hubs;
}

function parseHubBuffer(value, sheetName, header, rowIndex) {
  if (!/^\d+$/.test(value)) {
    throw new Error(
      `Worksheet "${sheetName}" must set ${header} to a non-negative whole number of minutes on row ${rowIndex}.`,
    );
  }

  const buffer = Number(value);
  if (!Number.isSafeInteger(buffer)) {
    throw new Error(
      `Worksheet "${sheetName}" must set ${header} to a safe whole number of minutes on row ${rowIndex}.`,
    );
  }

  return buffer;
}

function findUniqueHeader(rows, sharedStrings, headerName, sheetName) {
  const headers = findHeaderLocations(rows, sharedStrings, headerName);
  if (headers.length !== 1) {
    throw new Error(
      `Worksheet "${sheetName}" must contain exactly one ${headerName} column header; found ${headers.length}.`,
    );
  }

  return headers[0];
}

function findOptionalUniqueHeader(rows, sharedStrings, headerName, sheetName) {
  const headers = findHeaderLocations(rows, sharedStrings, headerName);
  if (headers.length > 1) {
    throw new Error(
      `Worksheet "${sheetName}" must contain at most one ${headerName} column header; found ${headers.length}.`,
    );
  }

  return headers[0] || null;
}

function findUniqueHeaderFromAliases(
  rows,
  sharedStrings,
  headerNames,
  sheetName,
) {
  const headers = headerNames.flatMap((name) =>
    findHeaderLocations(rows, sharedStrings, name).map((header) => ({
      ...header,
      name,
    })),
  );
  if (headers.length !== 1) {
    throw new Error(
      `Worksheet "${sheetName}" must contain exactly one ${headerNames.join(
        " or ",
      )} column header; found ${headers.length}.`,
    );
  }

  return headers[0];
}

function findHeaderLocations(rows, sharedStrings, headerName) {
  const headers = [];
  for (const row of rows) {
    for (const cell of row.getElementsByTagNameNS("*", "c")) {
      if (readCellValue(cell, sharedStrings).trim().toUpperCase() === headerName) {
        headers.push({
          column: columnIndexFromReference(cell.getAttribute("r")),
          row: rowIndexFromReference(cell.getAttribute("r")),
        });
      }
    }
  }

  return headers;
}

function readStages(rows, sharedStrings, sheetName) {
  const idHeader = findUniqueHeaderFromAliases(
    rows,
    sharedStrings,
    ["CASE_STAGE_ID", "STAGE_ID"],
    sheetName,
  );
  const textHeader = findUniqueHeaderFromAliases(
    rows,
    sharedStrings,
    ["CASE_STAGE_TEXT", "STAGE_TEXT"],
    sheetName,
  );
  if (idHeader.row !== textHeader.row) {
    throw new Error(
      `Worksheet "${sheetName}" must place CASE_STAGE_ID and CASE_STAGE_TEXT in the same table header row.`,
    );
  }

  const stageRows = new Map();
  for (const row of rows) {
    for (const cell of row.getElementsByTagNameNS("*", "c")) {
      const reference = cell.getAttribute("r");
      const rowIndex = rowIndexFromReference(reference);
      if (rowIndex <= idHeader.row) {
        continue;
      }

      const column = columnIndexFromReference(reference);
      if (column !== idHeader.column && column !== textHeader.column) {
        continue;
      }

      const stage = stageRows.get(rowIndex) || { id: "", text: "" };
      if (column === idHeader.column) {
        stage.id = readCellValue(cell, sharedStrings).trim();
      } else {
        stage.text = readCellValue(cell, sharedStrings).trim();
      }
      stageRows.set(rowIndex, stage);
    }
  }

  const stages = [];
  const ids = new Set();
  for (const [rowIndex, stage] of [...stageRows].sort(([left], [right]) => left - right)) {
    if (!stage.id && !stage.text) {
      continue;
    }
    if (!stage.id || !stage.text) {
      throw new Error(
        `Worksheet "${sheetName}" must provide both CASE_STAGE_ID and CASE_STAGE_TEXT on stage row ${rowIndex}.`,
      );
    }

    const normalizedId = stage.id.toLocaleUpperCase();
    if (ids.has(normalizedId)) {
      throw new Error(
        `Stage ID "${stage.id}" appears more than once on the "${sheetName}" worksheet.`,
      );
    }
    ids.add(normalizedId);
    stages.push({ ...stage, id: normalizedId });
  }

  if (stages.length === 0) {
    throw new Error(
      `Worksheet "${sheetName}" is marked CASE_STAGED=TRUE but has no stages.`,
    );
  }

  return stages;
}

function readQuestions(
  rows,
  sharedStrings,
  sheetName,
  stageOptions,
  partnerIds,
) {
  const requiredHeaders = [
    "QUESTION_ID",
    "QUESTION_TYPE",
    "QUESTION_TEXT",
    "QUESTION_JERARCHY",
  ];
  const optionalHeaders = [
    "QUESTION_PARENT_ID",
    "QUESTION_PARENT_VALUE",
    "SELECTION_ID",
    "CONDITION_GROUP",
    "CONDITION_QUESTION_EV",
    "QUESTION_CONDITION_GROUP",
    "QUESTION_CONDITION_VALUE",
    "QUESTION_PARTNER_ID",
  ];
  const allHeaders = [...requiredHeaders, ...optionalHeaders];
  const headers = new Map(
    allHeaders.map((name) => [
      name,
      findHeaderLocations(rows, sharedStrings, name),
    ]),
  );
  const headerCount = [...headers.values()].filter(
    (locations) => locations.length > 0,
  ).length;
  if (headerCount === 0) {
    return [];
  }

  for (const name of requiredHeaders) {
    const locations = headers.get(name);
    if (locations.length !== 1) {
      throw new Error(
        `Worksheet "${sheetName}" must contain exactly one ${name} column header; found ${locations.length}.`,
      );
    }
  }

  for (const name of optionalHeaders) {
    const locations = headers.get(name);
    if (locations.length > 1) {
      throw new Error(
        `Worksheet "${sheetName}" must contain at most one ${name} column header; found ${locations.length}.`,
      );
    }
  }
  const hasParentIdHeader = headers.get("QUESTION_PARENT_ID").length === 1;
  const hasParentValueHeader =
    headers.get("QUESTION_PARENT_VALUE").length === 1;
  if (hasParentIdHeader !== hasParentValueHeader) {
    throw new Error(
      `Worksheet "${sheetName}" must include both QUESTION_PARENT_ID and QUESTION_PARENT_VALUE headers.`,
    );
  }
  const hasConditionGroupHeader =
    headers.get("CONDITION_GROUP").length === 1;
  const hasConditionQuestionValueHeader =
    headers.get("CONDITION_QUESTION_EV").length === 1;
  if (hasConditionGroupHeader !== hasConditionQuestionValueHeader) {
    throw new Error(
      `Worksheet "${sheetName}" must include both CONDITION_GROUP and CONDITION_QUESTION_EV headers.`,
    );
  }
  const hasQuestionConditionGroupHeader =
    headers.get("QUESTION_CONDITION_GROUP").length === 1;
  const hasQuestionConditionValueHeader =
    headers.get("QUESTION_CONDITION_VALUE").length === 1;
  if (
    hasQuestionConditionGroupHeader !== hasQuestionConditionValueHeader
  ) {
    throw new Error(
      `Worksheet "${sheetName}" must include both QUESTION_CONDITION_GROUP and QUESTION_CONDITION_VALUE headers.`,
    );
  }

  const headerRow = headers.get("QUESTION_ID")[0].row;
  for (const [name, locations] of headers) {
    if (locations.length === 1 && locations[0].row !== headerRow) {
      throw new Error(
        `Worksheet "${sheetName}" must place all QUESTION_ headers in the same row.`,
      );
    }
  }

  const columns = new Map(
    [...headers]
      .filter(([, locations]) => locations.length === 1)
      .map(([name, locations]) => [locations[0].column, name]),
  );
  const questionRows = new Map();
  for (const row of rows) {
    for (const cell of row.getElementsByTagNameNS("*", "c")) {
      const reference = cell.getAttribute("r");
      const rowIndex = rowIndexFromReference(reference);
      if (rowIndex <= headerRow) {
        continue;
      }

      const column = columnIndexFromReference(reference);
      const name = columns.get(column);
      if (!name) {
        continue;
      }

      const question = questionRows.get(rowIndex) || {};
      question[name] = readCellValue(cell, sharedStrings).trim();
      questionRows.set(rowIndex, question);
    }
  }

  const questions = [];
  const ids = new Set();
  const orders = new Set();
  for (const [rowIndex, row] of [...questionRows].sort(
    ([left], [right]) => left - right,
  )) {
    const values = requiredHeaders.map((name) => row[name] || "");
    if (values.every((value) => !value)) {
      continue;
    }
    if (values.some((value) => !value)) {
      throw new Error(
        `Worksheet "${sheetName}" must fill QUESTION_ID, QUESTION_TYPE, QUESTION_TEXT, and QUESTION_JERARCHY on question row ${rowIndex}.`,
      );
    }

    const parentId = (row.QUESTION_PARENT_ID || "").toUpperCase();
    const parentValueText = (row.QUESTION_PARENT_VALUE || "").toUpperCase();
    if (Boolean(parentId) !== Boolean(parentValueText)) {
      throw new Error(
        `Worksheet "${sheetName}" must provide both QUESTION_PARENT_ID and QUESTION_PARENT_VALUE on question row ${rowIndex}, or leave both blank.`,
      );
    }
    if (parentValueText && !["TRUE", "FALSE"].includes(parentValueText)) {
      throw new Error(
        `Question "${row.QUESTION_ID}" on worksheet "${sheetName}" must set QUESTION_PARENT_VALUE to TRUE or FALSE.`,
      );
    }
    const conditionGroup = (row.CONDITION_GROUP || "").toUpperCase();
    const conditionQuestionValueText = (
      row.CONDITION_QUESTION_EV || ""
    ).toUpperCase();
    if (Boolean(conditionGroup) !== Boolean(conditionQuestionValueText)) {
      throw new Error(
        `Question "${row.QUESTION_ID}" must provide both CONDITION_GROUP and CONDITION_QUESTION_EV, or leave both blank.`,
      );
    }
    if (
      conditionQuestionValueText &&
      !["TRUE", "FALSE"].includes(conditionQuestionValueText)
    ) {
      throw new Error(
        `Question "${row.QUESTION_ID}" must set CONDITION_QUESTION_EV to TRUE or FALSE.`,
      );
    }
    const visibilityConditionGroup = (
      row.QUESTION_CONDITION_GROUP || ""
    ).toUpperCase();
    const visibilityConditionValueText = (
      row.QUESTION_CONDITION_VALUE || ""
    ).toUpperCase();
    const partnerId = (row.QUESTION_PARTNER_ID || "").trim().toUpperCase();
    if (
      Boolean(visibilityConditionGroup) !==
      Boolean(visibilityConditionValueText)
    ) {
      throw new Error(
        `Question "${row.QUESTION_ID}" must provide both QUESTION_CONDITION_GROUP and QUESTION_CONDITION_VALUE, or leave both blank.`,
      );
    }
    if (
      visibilityConditionValueText &&
      !["TRUE", "FALSE"].includes(visibilityConditionValueText)
    ) {
      throw new Error(
        `Question "${row.QUESTION_ID}" must set QUESTION_CONDITION_VALUE to TRUE or FALSE.`,
      );
    }
    if (partnerId && !partnerIds.has(partnerId)) {
      throw new Error(
        `Question "${row.QUESTION_ID}" references unknown PARTNER_ID "${partnerId}" in QUESTION_PARTNER_ID.`,
      );
    }

    const [id, type, text, hierarchyText] = values;
    const normalizedId = id.toUpperCase();
    const {
      stageId,
      section,
      partnerId: idPartnerId,
    } = parseQuestionId(
      normalizedId,
      sheetName,
      stageOptions,
      stageOptions.length > 0,
      partnerIds,
    );
    if (idPartnerId && partnerId && idPartnerId !== partnerId) {
      throw new Error(
        `Question "${id}" contains PARTNER_ID "${idPartnerId}" in its ID, which conflicts with QUESTION_PARTNER_ID "${partnerId}".`,
      );
    }
    const effectivePartnerId = idPartnerId || partnerId;
    if (ids.has(normalizedId)) {
      throw new Error(
        `Question ID "${id}" appears more than once on the "${sheetName}" worksheet.`,
      );
    }
    ids.add(normalizedId);

    const questionType = type.toUpperCase();
    if (
      !["YESNO", "INPUT", "SELECTION", "EXSELECTION", "TEXT"].includes(
        questionType,
      )
    ) {
      throw new Error(
        `Question "${id}" has unsupported QUESTION_TYPE "${type}". Supported types are YESNO, INPUT, SELECTION, EXSELECTION, and TEXT.`,
      );
    }
    const selectionId = (row.SELECTION_ID || "").trim().toUpperCase();
    if (["SELECTION", "EXSELECTION"].includes(questionType) && !selectionId) {
      throw new Error(
        `Question "${id}" on worksheet "${sheetName}" must provide a SELECTION_ID.`,
      );
    }
    if (conditionGroup && !["YESNO", "SELECTION", "EXSELECTION"].includes(questionType)) {
      throw new Error(
        `Question "${id}" must be YESNO, SELECTION, or EXSELECTION to belong to a CONDITION_GROUP.`,
      );
    }
    if (!["SELECTION", "EXSELECTION"].includes(questionType) && selectionId) {
      throw new Error(
        `Question "${id}" on worksheet "${sheetName}" must leave SELECTION_ID blank unless QUESTION_TYPE is SELECTION or EXSELECTION.`,
      );
    }

    const hierarchy = Number(hierarchyText);
    if (!Number.isSafeInteger(hierarchy) || hierarchy < 0) {
      throw new Error(
        `Question "${id}" must have a non-negative integer QUESTION_JERARCHY.`,
      );
    }
    const orderKey = `${stageId || "CASE"}:${hierarchy}`;
    if (orders.has(orderKey)) {
      throw new Error(
        `Worksheet "${sheetName}" has more than one question with QUESTION_JERARCHY ${hierarchy} for stage "${stageId}".`,
      );
    }
    orders.add(orderKey);
    questions.push({
      id,
      stageId,
      section,
      type: questionType,
      text,
      hierarchy,
      selectionId: selectionId || null,
      parentId: parentId || null,
      parentValue:
        parentValueText === "TRUE"
          ? true
          : parentValueText === "FALSE"
            ? false
            : null,
      conditionGroup: conditionGroup || null,
      conditionQuestionValue:
        conditionQuestionValueText === "TRUE"
            ? true
            : conditionQuestionValueText === "FALSE"
              ? false
              : null,
      visibilityConditionGroup: visibilityConditionGroup || null,
      visibilityConditionValue:
        visibilityConditionValueText === "TRUE"
            ? true
            : visibilityConditionValueText === "FALSE"
              ? false
              : null,
      partnerId: effectivePartnerId || null,
    });
  }

  const questionsById = new Map(
    questions.map((question) => [question.id.toUpperCase(), question]),
  );
  const conditionGroups = new Map();
  for (const question of questions) {
    if (!question.conditionGroup) {
      continue;
    }

    const groupKey = getConditionGroupKey(
      question.stageId,
      question.conditionGroup,
    );
    const members = conditionGroups.get(groupKey) || [];
    members.push(question);
    conditionGroups.set(groupKey, members);
  }
  for (const question of questions) {
    if (question.parentId) {
      const parent = questionsById.get(question.parentId);
      if (!parent) {
        throw new Error(
          `Question "${question.id}" on worksheet "${sheetName}" references missing QUESTION_PARENT_ID "${question.parentId}".`,
        );
      }
      if (parent.stageId && parent.stageId !== question.stageId) {
        throw new Error(
          `Question "${question.id}" and its parent "${parent.id}" must belong to the same stage, or the parent must be stage-independent.`,
        );
      }
      if (!["YESNO", "SELECTION", "EXSELECTION", "TEXT"].includes(parent.type)) {
        throw new Error(
          `Question "${question.id}" must reference a YESNO, SELECTION, EXSELECTION, or TEXT question as its parent.`,
        );
      }
      if (parent.type === "TEXT" && question.parentValue !== false) {
        throw new Error(
          `Question "${question.id}" must set QUESTION_PARENT_VALUE to FALSE when its parent "${parent.id}" is TEXT.`,
        );
      }
      if (parent.hierarchy >= question.hierarchy) {
        throw new Error(
          `Question "${question.id}" must have a higher QUESTION_JERARCHY than its parent "${parent.id}".`,
        );
      }
      question.parentId = parent.id;
    }

    if (!question.visibilityConditionGroup) {
      continue;
    }
    const stageGroupKey = getConditionGroupKey(
      question.stageId,
      question.visibilityConditionGroup,
    );
    const globalGroupKey = getConditionGroupKey(
      null,
      question.visibilityConditionGroup,
    );
    const members =
      conditionGroups.get(stageGroupKey) ||
      (question.stageId ? conditionGroups.get(globalGroupKey) : null);
    if (!members) {
      throw new Error(
        `Question "${question.id}" references missing CONDITION_GROUP "${question.visibilityConditionGroup}".`,
      );
    }
    if (
      members.some(
        (member) =>
          member.id === question.id ||
          member.parentId === question.id ||
          member.visibilityConditionGroup === question.visibilityConditionGroup,
      )
    ) {
      throw new Error(
        `Question "${question.id}" has a circular visibility dependency with CONDITION_GROUP "${question.visibilityConditionGroup}".`,
      );
    }
  }

  return questions.sort(
    (left, right) =>
      (left.stageId || "").localeCompare(right.stageId || "") ||
      left.hierarchy - right.hierarchy,
  );
}

function parseQuestionId(
  id,
  sheetName,
  stageOptions,
  staged,
  partnerIds,
) {
  let remainder = id;
  let stageId = null;
  if (staged) {
    const stage = [...stageOptions]
      .sort((left, right) => right.id.length - left.id.length)
      .find(({ id: candidateId }) => id.startsWith(`${candidateId}_`));
    if (stage) {
      stageId = stage.id;
      remainder = id.slice(stage.id.length + 1);
    }
  }

  let section = null;
  for (const candidate of ["PARTNER", "TRANSCO"]) {
    if (remainder.startsWith(`${candidate}_`)) {
      section = candidate;
      remainder = remainder.slice(candidate.length + 1);
      break;
    }
  }
  const partnerMatch = findPartnerIdInTokens(
    remainder.split("_"),
    partnerIds,
    `Question "${id}"`,
    sheetName,
  );
  if (!/^[A-Z0-9]+(?:_[A-Z0-9]+)*$/.test(remainder)) {
    throw new Error(
      `Question ID "${id}" on worksheet "${sheetName}" has an invalid stage or section parser.`,
    );
  }

  return { stageId, section, partnerId: partnerMatch?.id || null };
}

function findPartnerIdInTokens(tokens, partnerIds, entity, sheetName) {
  const sortedPartnerIds = [...partnerIds].sort(
    (left, right) =>
      right.split("_").length - left.split("_").length ||
      right.length - left.length,
  );
  const matches = [];
  for (let index = 0; index < tokens.length; index += 1) {
    const partnerId = sortedPartnerIds.find((candidate) => {
      const partnerTokens = candidate.split("_");
      return partnerTokens.every(
        (token, offset) => tokens[index + offset] === token,
      );
    });
    if (!partnerId) {
      continue;
    }

    const end = index + partnerId.split("_").length - 1;
    matches.push({ id: partnerId, start: index, end });
    index = end;
  }

  if (matches.length > 1) {
    throw new Error(
      `${entity} on worksheet "${sheetName}" may contain only one PARTNER_ID; found ${matches.map(({ id }) => `"${id}"`).join(", ")}.`,
    );
  }
  return matches[0] || null;
}

function readSnippets(
  rows,
  sharedStrings,
  sheetName,
  staged,
  stageOptions,
  questions,
  partnerIds,
) {
  const requiredHeaders = [
    "SNIPPET_ID",
    "SNIPPET_TEXT",
    "SNIPPET_ORDER",
  ];
  const optionalHeaders = [
    "SNIPPET_PARENT_ID",
    "SNIPPET_PARENT_VALUE",
    "SNIPPET_CONDITION_GROUP",
    "SNIPPET_CONDITION_VALUE",
    "SNIPPET_CONDITION_MODE",
  ];
  const allHeaders = [...requiredHeaders, ...optionalHeaders];
  const headers = new Map(
    allHeaders.map((name) => [
      name,
      findHeaderLocations(rows, sharedStrings, name),
    ]),
  );
  const headerCount = [...headers.values()].filter(
    (locations) => locations.length > 0,
  ).length;
  const misspelledConditionGroupHeader = findHeaderLocations(
    rows,
    sharedStrings,
    "SNIPET_CONDITION_GROUP",
  );
  if (misspelledConditionGroupHeader.length > 0) {
    throw new Error(
      `Worksheet "${sheetName}" has a misspelled SNIPET_CONDITION_GROUP header; rename it to SNIPPET_CONDITION_GROUP.`,
    );
  }
  if (headerCount === 0) {
    return [];
  }

  for (const name of requiredHeaders) {
    const locations = headers.get(name);
    if (locations.length !== 1) {
      throw new Error(
        `Worksheet "${sheetName}" must contain exactly one ${name} column header; found ${locations.length}.`,
      );
    }
  }

  for (const name of optionalHeaders) {
    const locations = headers.get(name);
    if (locations.length > 1) {
      throw new Error(
        `Worksheet "${sheetName}" must contain at most one ${name} column header; found ${locations.length}.`,
      );
    }
  }
  const hasParentIdHeader = headers.get("SNIPPET_PARENT_ID").length === 1;
  const hasParentValueHeader =
    headers.get("SNIPPET_PARENT_VALUE").length === 1;
  if (hasParentIdHeader !== hasParentValueHeader) {
    throw new Error(
      `Worksheet "${sheetName}" must include both SNIPPET_PARENT_ID and SNIPPET_PARENT_VALUE headers.`,
    );
  }
  const hasConditionGroupHeader =
    headers.get("SNIPPET_CONDITION_GROUP").length === 1;
  const hasConditionValueHeader =
    headers.get("SNIPPET_CONDITION_VALUE").length === 1;
  if (hasConditionGroupHeader !== hasConditionValueHeader) {
    throw new Error(
      `Worksheet "${sheetName}" must include both SNIPPET_CONDITION_GROUP and SNIPPET_CONDITION_VALUE headers.`,
    );
  }

  const headerRow = headers.get("SNIPPET_ID")[0].row;
  for (const [name, locations] of headers) {
    if (locations.length === 1 && locations[0].row !== headerRow) {
      throw new Error(
        `Worksheet "${sheetName}" must place all SNIPPET_ headers in the same row.`,
      );
    }
  }

  const columns = new Map(
    [...headers]
      .filter(([, locations]) => locations.length === 1)
      .map(([name, locations]) => [locations[0].column, name]),
  );
  const snippetRows = new Map();
  for (const row of rows) {
    for (const cell of row.getElementsByTagNameNS("*", "c")) {
      const reference = cell.getAttribute("r");
      const rowIndex = rowIndexFromReference(reference);
      if (rowIndex <= headerRow) {
        continue;
      }

      const column = columnIndexFromReference(reference);
      const name = columns.get(column);
      if (!name) {
        continue;
      }

      const snippet = snippetRows.get(rowIndex) || {};
      const value = readCellValue(cell, sharedStrings);
      snippet[name] = name === "SNIPPET_TEXT" ? value : value.trim();
      snippetRows.set(rowIndex, snippet);
    }
  }

  const questionsById = new Map(
    questions.map((question) => [question.id.toUpperCase(), question]),
  );
  const snippets = [];
  const ids = new Set();
  for (const [rowIndex, row] of [...snippetRows].sort(
    ([left], [right]) => left - right,
  )) {
    const values = allHeaders.map((name) => row[name] || "");
    if (values.every((value) => !value.trim())) {
      continue;
    }
    if (requiredHeaders.some((name) => !row[name]?.trim())) {
      throw new Error(
        `Worksheet "${sheetName}" must fill SNIPPET_ID, SNIPPET_TEXT, and SNIPPET_ORDER on snippet row ${rowIndex}.`,
      );
    }

    const id = row.SNIPPET_ID.trim();
    const text = row.SNIPPET_TEXT;
    const orderText = row.SNIPPET_ORDER.trim();
    const normalizedId = id.toUpperCase();
    if (ids.has(normalizedId)) {
      throw new Error(
        `SNIPPET_ID "${id}" appears more than once on the "${sheetName}" worksheet.`,
      );
    }
    ids.add(normalizedId);

    if (!text.trim()) {
      throw new Error(
        `Snippet "${id}" on worksheet "${sheetName}" must have non-empty SNIPPET_TEXT.`,
      );
    }

    const { stageId, recipient, template, partnerId } = parseSnippetId(
      id,
      sheetName,
      stageOptions,
      staged,
      partnerIds,
    );

    const order = Number(orderText);
    if (!Number.isSafeInteger(order) || order < 0) {
      throw new Error(
        `Snippet "${id}" must have a non-negative integer SNIPPET_ORDER.`,
      );
    }

    const parentId = (row.SNIPPET_PARENT_ID || "").toUpperCase();
    const parentValueText = (row.SNIPPET_PARENT_VALUE || "").toUpperCase();
    if (Boolean(parentId) !== Boolean(parentValueText)) {
      throw new Error(
        `Snippet "${id}" must provide both SNIPPET_PARENT_ID and SNIPPET_PARENT_VALUE, or leave both blank.`,
      );
    }
    if (
      parentValueText &&
      !["TRUE", "FALSE"].includes(parentValueText)
    ) {
      throw new Error(
        `Snippet "${id}" must set SNIPPET_PARENT_VALUE to TRUE or FALSE.`,
      );
    }

    const conditionGroup = (
      row.SNIPPET_CONDITION_GROUP || ""
    ).toUpperCase();
    const conditionValueText = (
      row.SNIPPET_CONDITION_VALUE || ""
    ).toUpperCase();
    const conditionMode = (row.SNIPPET_CONDITION_MODE || "").toUpperCase();
    if (conditionGroup && !conditionMode) {
      throw new Error(
        `Snippet "${id}" has SNIPPET_CONDITION_GROUP set; enter MATCH or NOT_TRUE in SNIPPET_CONDITION_MODE.`,
      );
    }
    if (!conditionGroup && conditionMode) {
      throw new Error(
        `Snippet "${id}" must leave SNIPPET_CONDITION_MODE blank when SNIPPET_CONDITION_GROUP is blank.`,
      );
    }
    if (conditionMode && !["MATCH", "NOT_TRUE"].includes(conditionMode)) {
      throw new Error(
        `Snippet "${id}" must set SNIPPET_CONDITION_MODE to MATCH or NOT_TRUE.`,
      );
    }
    if (
      conditionMode === "MATCH" &&
      !["TRUE", "FALSE"].includes(conditionValueText)
    ) {
      throw new Error(
        `Snippet "${id}" must set SNIPPET_CONDITION_VALUE to TRUE or FALSE when SNIPPET_CONDITION_MODE is MATCH.`,
      );
    }
    if (conditionMode === "NOT_TRUE" && conditionValueText) {
      throw new Error(
        `Snippet "${id}" must leave SNIPPET_CONDITION_VALUE blank when SNIPPET_CONDITION_MODE is NOT_TRUE.`,
      );
    }
    if (!conditionMode && conditionValueText) {
      throw new Error(
        `Snippet "${id}" must leave SNIPPET_CONDITION_VALUE blank when SNIPPET_CONDITION_GROUP is blank.`,
      );
    }

    if (parentId) {
      const parentQuestion = questionsById.get(parentId);
      if (!parentQuestion) {
        throw new Error(
          `Snippet "${id}" references missing QUESTION_ID "${parentId}" in SNIPPET_PARENT_ID.`,
        );
      }
      if (
        stageId &&
        parentQuestion.stageId &&
        parentQuestion.stageId !== stageId
      ) {
        throw new Error(
          `Snippet "${id}" and parent "${parentId}" must belong to the same stage, or the parent must be stage-independent.`,
        );
      }
      if (!["YESNO", "SELECTION", "EXSELECTION"].includes(parentQuestion.type)) {
        throw new Error(
          `Snippet "${id}" parent "${parentId}" must reference a YESNO, SELECTION, or EXSELECTION question.`,
        );
      }
    }

    if (
      conditionGroup &&
      !questions.some(
        (question) =>
          question.conditionGroup === conditionGroup &&
          (!stageId || !question.stageId || question.stageId === stageId),
      )
    ) {
      throw new Error(
        `Snippet "${id}" references missing CONDITION_GROUP "${conditionGroup}".`,
      );
    }

    snippets.push({
      id,
      stageId,
      recipient,
      template,
      text,
      order,
      parentId: parentId || null,
      parentValue:
        parentValueText === "TRUE"
          ? true
          : parentValueText === "FALSE"
            ? false
            : null,
      conditionGroup: conditionGroup || null,
      conditionMode: conditionMode || null,
      conditionValue:
        conditionValueText === "TRUE"
          ? true
          : conditionValueText === "FALSE"
            ? false
            : null,
      partnerId,
    });
  }

  return snippets;
}

function parseSnippetId(
  id,
  sheetName,
  stageOptions,
  staged,
  partnerIds,
) {
  let normalizedId = id.toUpperCase();
  let stageId = null;
  if (staged) {
    const stage = [...stageOptions]
      .sort((left, right) => right.id.length - left.id.length)
      .find(({ id: candidateId }) =>
        normalizedId.startsWith(`${candidateId}_`),
      );
    if (stage) {
      stageId = stage.id;
      normalizedId = normalizedId.slice(stage.id.length + 1);
    }
  }

  const tokens = normalizedId.split("_");
  const recipient = tokens[0];
  const templateToken = tokens[1];
  const suffixTokens = tokens.slice(2);
  const partnerMatch = findPartnerIdInTokens(
    suffixTokens,
    partnerIds,
    `SNIPPET_ID "${id}"`,
    sheetName,
  );
  const suffix = suffixTokens
    .filter(
      (_, index) =>
        !partnerMatch || index < partnerMatch.start || index > partnerMatch.end,
    )
    .join("_");
  const template =
    templateToken === "RESBOX" ? "RESOLUTION" : templateToken;
  if (
    !["PARTNER", "TRANSCO", "RESOLUTION"].includes(recipient) ||
    (recipient === "RESOLUTION"
      ? templateToken !== "RESBOX"
      : !["BODY", "SUBJECT"].includes(template)) ||
    !/^[A-Z0-9]+(?:_[A-Z0-9]+)*$/.test(suffix)
  ) {
    const stageParser = staged ? "[optional CASE_STAGE_ID_] " : "";
    throw new Error(
      `SNIPPET_ID "${id}" on worksheet "${sheetName}" must use ${stageParser}RECIPIENT_TEMPLATE_SUFFIX, for example OPEN_PARTNER_BODY_GREETING or RESOLUTION_RESBOX_GREETING.`,
    );
  }

  return {
    stageId,
    recipient,
    template,
    partnerId: partnerMatch?.id || null,
  };
}

function readColumnValues(rows, header, sharedStrings) {
  const values = [];
  for (const row of rows) {
    for (const cell of row.getElementsByTagNameNS("*", "c")) {
      const reference = cell.getAttribute("r");
      if (
        columnIndexFromReference(reference) === header.column &&
        rowIndexFromReference(reference) > header.row
      ) {
        const value = readCellValue(cell, sharedStrings).trim();
        if (value) {
          values.push(value);
        }
      }
    }
  }

  return values;
}

function requireSingleValue(values, sheetName, header) {
  if (values.length !== 1) {
    throw new Error(
      `Worksheet "${sheetName}" must contain exactly one non-empty value below ${header}; found ${values.length}.`,
    );
  }

  return values[0];
}

function readOptionalSingleValue(values, sheetName, header) {
  if (values.length > 1) {
    throw new Error(
      `Worksheet "${sheetName}" must contain at most one non-empty value below ${header}; found ${values.length}.`,
    );
  }

  return values[0] || "";
}

function parseBooleanFlag(value, sheetName, header) {
  if (value.toUpperCase() === "TRUE") {
    return true;
  }
  if (value.toUpperCase() === "FALSE") {
    return false;
  }

  throw new Error(
    `Worksheet "${sheetName}" must set ${header} to TRUE or FALSE; found "${value}".`,
  );
}

function parseSharedStrings(xmlDocument) {
  return [
    ...xmlDocument.getElementsByTagNameNS("*", "si"),
  ].map((item) =>
    [...item.getElementsByTagNameNS("*", "t")]
      .map((node) => node.textContent)
      .join(""),
  );
}

function readCellValue(cell, sharedStrings) {
  const type = cell.getAttribute("t");

  if (type === "inlineStr") {
    return [...cell.getElementsByTagNameNS("*", "t")]
      .map((node) => node.textContent)
      .join("");
  }

  const valueNode = cell.getElementsByTagNameNS("*", "v")[0];
  if (!valueNode) {
    return "";
  }

  const value = valueNode.textContent;
  if (type === "s") {
    const sharedString = sharedStrings[Number(value)];
    if (sharedString === undefined) {
      throw new Error("The workbook contains an invalid shared-string reference.");
    }
    return sharedString;
  }

  if (type === "b") {
    if (value === "1") {
      return "TRUE";
    }
    if (value === "0") {
      return "FALSE";
    }
  }

  return value;
}

function columnIndexFromReference(reference) {
  const letters = reference.match(/^[A-Z]+/i)?.[0];
  if (!letters) {
    throw new Error("The workbook contains a cell with an invalid reference.");
  }

  return [...letters.toUpperCase()].reduce(
    (column, letter) => column * 26 + letter.charCodeAt(0) - 64,
    0,
  );
}

function rowIndexFromReference(reference) {
  const row = Number(reference.match(/\d+$/)?.[0]);
  if (!Number.isSafeInteger(row) || row < 1) {
    throw new Error("The workbook contains a cell with an invalid reference.");
  }

  return row;
}

function resolveWorkbookPath(target) {
  const segments = target.startsWith("/") ? [] : ["xl"];

  for (const segment of target.replace(/^\/+/, "").split("/")) {
    if (segment === "..") {
      if (segments.length === 0) {
        throw new Error("The workbook contains an invalid worksheet path.");
      }
      segments.pop();
    } else if (segment !== "." && segment !== "") {
      segments.push(segment);
    }
  }

  return segments.join("/");
}

function parseXml(xmlText) {
  const xmlDocument = new DOMParser().parseFromString(xmlText, "application/xml");
  if (xmlDocument.getElementsByTagName("parsererror").length > 0) {
    throw new Error("The repository workbook contains invalid XML.");
  }
  return xmlDocument;
}

async function readZipText(entries, path) {
  const entry = entries.get(path);
  if (!entry) {
    throw new Error(`The repository workbook is missing "${path}".`);
  }

  return new TextDecoder().decode(await readZipEntry(entry));
}

async function readZipEntries(buffer) {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const endOfCentralDirectory = findEndOfCentralDirectory(view);
  const entryCount = view.getUint16(endOfCentralDirectory + 10, true);
  const centralDirectoryOffset = view.getUint32(endOfCentralDirectory + 16, true);
  const entries = new Map();
  const decoder = new TextDecoder();
  let cursor = centralDirectoryOffset;

  for (let index = 0; index < entryCount; index += 1) {
    if (cursor + 46 > view.byteLength || view.getUint32(cursor, true) !== 0x02014b50) {
      throw new Error("The repository file has an invalid ZIP directory.");
    }

    const flags = view.getUint16(cursor + 8, true);
    const compression = view.getUint16(cursor + 10, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const uncompressedSize = view.getUint32(cursor + 24, true);
    const fileNameLength = view.getUint16(cursor + 28, true);
    const extraLength = view.getUint16(cursor + 30, true);
    const commentLength = view.getUint16(cursor + 32, true);
    const localHeaderOffset = view.getUint32(cursor + 42, true);
    const nameStart = cursor + 46;
    const nextEntry = nameStart + fileNameLength + extraLength + commentLength;

    if (nextEntry > view.byteLength) {
      throw new Error("The repository file has a truncated ZIP directory.");
    }
    if (flags & 1) {
      throw new Error("Password-protected repository workbooks are not supported.");
    }
    if (
      compressedSize === 0xffffffff ||
      uncompressedSize === 0xffffffff ||
      localHeaderOffset === 0xffffffff
    ) {
      throw new Error("ZIP64 repository workbooks are not supported.");
    }

    const name = decoder.decode(bytes.subarray(nameStart, nameStart + fileNameLength));
    entries.set(name, {
      bytes,
      compression,
      compressedSize,
      uncompressedSize,
      localHeaderOffset,
    });
    cursor = nextEntry;
  }

  return entries;
}

function findEndOfCentralDirectory(view) {
  const minimumOffset = Math.max(0, view.byteLength - 22 - 0xffff);
  for (let offset = view.byteLength - 22; offset >= minimumOffset; offset -= 1) {
    if (view.getUint32(offset, true) !== 0x06054b50) {
      continue;
    }

    const commentLength = view.getUint16(offset + 20, true);
    if (offset + 22 + commentLength !== view.byteLength) {
      continue;
    }

    const diskNumber = view.getUint16(offset + 4, true);
    const centralDirectoryDisk = view.getUint16(offset + 6, true);
    const diskEntryCount = view.getUint16(offset + 8, true);
    const entryCount = view.getUint16(offset + 10, true);
    const centralDirectorySize = view.getUint32(offset + 12, true);
    const centralDirectoryOffset = view.getUint32(offset + 16, true);
    if (
      diskNumber !== 0 ||
      centralDirectoryDisk !== 0 ||
      diskEntryCount !== entryCount ||
      centralDirectorySize === 0xffffffff ||
      centralDirectoryOffset === 0xffffffff
    ) {
      throw new Error("Multi-disk or ZIP64 repository workbooks are not supported.");
    }

    return offset;
  }

  throw new Error("The selected file is not a valid .xlsx workbook.");
}

async function readZipEntry(entry) {
  const view = new DataView(entry.bytes.buffer);
  const offset = entry.localHeaderOffset;

  if (offset + 30 > view.byteLength || view.getUint32(offset, true) !== 0x04034b50) {
    throw new Error("The repository workbook contains an invalid ZIP entry.");
  }

  const fileNameLength = view.getUint16(offset + 26, true);
  const extraLength = view.getUint16(offset + 28, true);
  const dataStart = offset + 30 + fileNameLength + extraLength;
  const dataEnd = dataStart + entry.compressedSize;
  if (dataEnd > entry.bytes.length) {
    throw new Error("The repository workbook contains a truncated ZIP entry.");
  }

  const compressedData = entry.bytes.subarray(dataStart, dataEnd);
  if (entry.compression === 0) {
    return compressedData;
  }
  if (entry.compression !== 8) {
    throw new Error(
      `The repository uses an unsupported ZIP compression method (${entry.compression}).`,
    );
  }
  if (typeof DecompressionStream === "undefined") {
    throw new Error(
      "This browser cannot decompress .xlsx files. Open the builder in a current version of Chrome or Edge.",
    );
  }

  try {
    const stream = new Blob([compressedData])
      .stream()
      .pipeThrough(new DecompressionStream("deflate-raw"));
    const decompressed = new Uint8Array(await new Response(stream).arrayBuffer());
    if (decompressed.length !== entry.uncompressedSize) {
      throw new Error("The decompressed file size does not match the ZIP directory.");
    }
    return decompressed;
  } catch (error) {
    throw new Error("Could not decompress the repository workbook.", { cause: error });
  }
}
