const repositoryFileInput = document.querySelector("#repository-file");
const repositoryPicker = document.querySelector("#repository-picker");
const repositoryStatus = document.querySelector("#repository-status");
const caseSelection = document.querySelector("#case-selection");
const caseLoadStatus = document.querySelector("#case-load-status");
const macroLoadStatus = document.querySelector("#macro-load-status");
const journeyCode = document.querySelector("#journey-code");
const referenceNumber = document.querySelector("#reference-number");
const partnerLanguage = document.querySelector("#partner-language");
const transcoLanguage = document.querySelector("#transco-language");
const partnerSubject = document.querySelector("#partner-subject");
const partnerTemplate = document.querySelector("#partner-template");
const transcoSubject = document.querySelector("#transco-subject");
const transcoTemplate = document.querySelector("#transco-template");
const resolutionField = document.querySelector("#resolution");
const partnerActionTaken = document.querySelector("#partner-action-taken");
const partnerActionReason = document.querySelector("#partner-action-reason");
const transcoActionTaken = document.querySelector("#transco-action-taken");
const transcoActionReason = document.querySelector("#transco-action-reason");
const partnerContactReason = document.querySelector("#partner-contact-reason");
const transcoContactReason = document.querySelector("#transco-contact-reason");
const partnerContactDetails = document.querySelector("#partner-contact-details");
const transcoContactDetails = document.querySelector("#transco-contact-details");
const partnerRequestedType = document.querySelector("#partner-requested-type");
const dnsEscalationField = document.querySelector("#dns-escalation-field");
const dnsEscalationStatus = document.querySelector("#dns-escalation-status");
const dnsOpeningQuestions = document.querySelector("#dns-opening-questions");
const flightArrivalHour = document.querySelector("#flight-arrival-hour");
const flightArrivalMinute = document.querySelector("#flight-arrival-minute");
const applicableBuffer = document.querySelector("#applicable-buffer");
const journeyStartTime = document.querySelector("#journey-start-time");
const fwtExpiredTime = document.querySelector("#fwt-expired-time");
const requiredWorkflowConfigurations = [
  "dnsReportedByPartner",
  "tnsReportedByTransco",
  "complaintsWorkflow",
];
const missingWorkflowConfigurations = requiredWorkflowConfigurations.filter(
  (name) => !window[name],
);
let repositoryData = null;
let macroErrors = [];
let subjectErrors = [];
const standardLanguageOptions = [...partnerLanguage.options].map(({ value, text }) => ({
  value,
  text,
}));

if (missingWorkflowConfigurations.length > 0) {
  macroLoadStatus.textContent = `Macro generation unavailable: missing workflow configuration (${missingWorkflowConfigurations.join(", ")}).`;
  repositoryFileInput.disabled = true;
  repositoryPicker.classList.add("is-disabled");
  repositoryStatus.textContent = "Workflow unavailable";
  for (const control of [
    caseSelection,
    journeyCode,
    referenceNumber,
    partnerLanguage,
    transcoLanguage,
    dnsEscalationStatus,
    document.querySelector("#agent-name"),
  ]) {
    control.disabled = true;
  }
}

for (const status of window.dnsReportedByPartner?.escalationStatuses || []) {
  dnsEscalationStatus.add(new Option(status, status));
}

repositoryFileInput.addEventListener("change", async () => {
  const repositoryFile = repositoryFileInput.files[0];

  if (!repositoryFile) {
    setCaseOptions([]);
    repositoryData = null;
    caseLoadStatus.textContent = "";
    clearMacroFields();
    setRepositoryStatus(false);
    return;
  }

  setRepositoryStatus(false, "Reading repository...");
  caseLoadStatus.textContent = "";
  caseSelection.disabled = true;

  try {
    repositoryData = await readRepositoryWorkbook(repositoryFile);
    setCaseOptions(repositoryData.cases);
    setRepositoryStatus(true);
    updateCaseMacro();
  } catch (error) {
    repositoryData = null;
    setCaseOptions([]);
    clearMacroFields();
    caseLoadStatus.textContent = error.message;
    setRepositoryStatus(false);
    console.error("Could not read the repository workbook.", error);
  } finally {
    caseSelection.disabled = false;
  }
});

caseSelection.addEventListener("change", () => updateCaseMacro());
dnsEscalationStatus.addEventListener("change", () => {
  if (
    caseSelection.value.trim().toLocaleLowerCase() ===
    window.dnsReportedByPartner.caseName
  ) {
    window.dnsReportedByPartner.renderWorkflow(dnsOpeningQuestions, dnsEscalationStatus.value);
  }
  updateCaseMacro(false);
});
dnsOpeningQuestions.addEventListener("dns-sla-change", () => updateCaseMacro(false));
dnsOpeningQuestions.addEventListener("dns-force-majeure-change", () => updateCaseMacro(false));
dnsOpeningQuestions.addEventListener("dns-desk-host-change", () => updateCaseMacro(false));
dnsOpeningQuestions.addEventListener("dns-ongoing-change", () => updateCaseMacro(false));
dnsOpeningQuestions.addEventListener("dns-closing-change", () => updateCaseMacro(false));
dnsOpeningQuestions.addEventListener("tns-report-cause-change", () => updateCaseMacro(false));
dnsOpeningQuestions.addEventListener("complaint-selection-change", () =>
  updateCaseMacro(false),
);
partnerLanguage.addEventListener("change", () => updateCaseMacro(false));
transcoLanguage.addEventListener("change", () => updateCaseMacro(false));
journeyCode.addEventListener("input", () => updateCaseMacro(false));
referenceNumber.addEventListener("input", () => {
  if (caseSelection.value.trim().toLocaleLowerCase() === window.tnsReportedByTransco.caseName) {
    updateCaseMacro(false);
  } else if (
    caseSelection.value.trim().toLocaleLowerCase() === window.complaintsWorkflow.caseName
  ) {
    updateCaseMacro(false);
  } else {
    updateSuggestedSubjects();
  }
});
document.querySelector("#agent-name").addEventListener("input", () => updateCaseMacro(false));
for (const input of [flightArrivalHour, flightArrivalMinute, applicableBuffer]) {
  input.addEventListener("input", updateTimeCalculator);
}

function updateTimeCalculator() {
  const hourText = flightArrivalHour.value.trim();
  const minuteText = flightArrivalMinute.value.trim();
  const bufferText = applicableBuffer.value.trim();
  if (!hourText || !minuteText || !bufferText || !/^\d+$/.test(bufferText)) {
    journeyStartTime.value = "--:--";
    fwtExpiredTime.value = "--:--";
    return;
  }

  const hour = Number(hourText);
  const minute = Number(minuteText);
  const buffer = Number(bufferText);
  if (
    !/^\d{1,2}$/.test(hourText) ||
    !/^\d{1,2}$/.test(minuteText) ||
    hour > 23 ||
    minute > 59 ||
    !Number.isSafeInteger(buffer)
  ) {
    journeyStartTime.value = "--:--";
    fwtExpiredTime.value = "--:--";
    return;
  }

  const journeyStartMinutes = hour * 60 + minute + buffer;
  journeyStartTime.value = formatClockTime(journeyStartMinutes);
  fwtExpiredTime.value = formatClockTime(journeyStartMinutes + 45);
}

function formatClockTime(totalMinutes) {
  const minutesInDay = 24 * 60;
  const normalizedMinutes = ((totalMinutes % minutesInDay) + minutesInDay) % minutesInDay;
  const hour = Math.floor(normalizedMinutes / 60);
  const minute = normalizedMinutes % 60;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function setRepositoryStatus(added, label = added ? "Repository added" : "Upload repository") {
  repositoryPicker.classList.toggle("is-added", added);
  repositoryStatus.textContent = label;
}

function setCaseOptions(cases) {
  const previousValue = caseSelection.value;
  const placeholder = new Option("Choose a case", "", true, true);
  placeholder.disabled = true;

  const options = cases.map((caseName) => new Option(caseName, caseName));
  caseSelection.replaceChildren(placeholder, ...options);
  caseSelection.value = cases.includes(previousValue) ? previousValue : "";
}

function setLanguageOptions(select, languages) {
  const previousValue = select.value;
  const availableLanguages = languages.map((language) => ({
    value: language,
    text: language,
  }));
  select.replaceChildren(
    ...availableLanguages.map(({ value, text }) => new Option(text, value)),
  );
  select.disabled = availableLanguages.length === 0;
  select.value = languages.includes(previousValue) ? previousValue : languages[0] || "";
}

function restoreStandardLanguageOptions(select) {
  const previousValue = select.value;
  select.replaceChildren(
    ...standardLanguageOptions.map(({ value, text }) => new Option(text, value)),
  );
  select.disabled = false;
  select.value = standardLanguageOptions.some(({ value }) => value === previousValue)
    ? previousValue
    : standardLanguageOptions[0]?.value || "";
}

async function readRepositoryWorkbook(file) {
  if (!file.name.toLowerCase().endsWith(".xlsx")) {
    throw new Error("Please select an .xlsx repository file.");
  }

  const entries = await readZipEntries(await file.arrayBuffer());
  const workbookXml = parseXml(await readZipText(entries, "xl/workbook.xml"));
  const relationshipsXml = parseXml(await readZipText(entries, "xl/_rels/workbook.xml.rels"));
  const workbook = workbookXml.documentElement;
  const relationships = new Map(
    [...relationshipsXml.getElementsByTagNameNS("*", "Relationship")].map((relationship) => [
      relationship.getAttribute("Id"),
      relationship.getAttribute("Target"),
    ]),
  );
  const worksheetEntries = [...workbook.getElementsByTagNameNS("*", "sheet")].map((sheet) => {
    const name = sheet.getAttribute("name").trim();
    const relationshipId = sheet.getAttributeNS(
      "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
      "id",
    );
    const target = relationships.get(relationshipId);

    if (!target) {
      throw new Error(`The "${name}" sheet could not be located in the workbook.`);
    }

    return { name, path: resolveWorkbookPath(target) };
  });
  const casesSheet = worksheetEntries.find(
    (sheet) => sheet.name.toLowerCase() === "cases",
  );

  if (!casesSheet) {
    throw new Error('The repository does not contain a "Cases" sheet.');
  }

  const sharedStringsEntry = entries.get("xl/sharedStrings.xml");
  const sharedStrings = sharedStringsEntry
    ? parseSharedStrings(parseXml(await readZipText(entries, "xl/sharedStrings.xml")))
    : [];
  const sheets = new Map();

  for (const sheet of worksheetEntries) {
    const xml = parseXml(await readZipText(entries, sheet.path));
    sheets.set(sheet.name.toLowerCase(), xml);
  }

  const complaintsSheet = sheets.get("workflow-complaints");
  const complaintData = complaintsSheet
    ? extractComplaints(complaintsSheet, sharedStrings)
    : {
        items: null,
        snippets: [],
        languages: [],
        hasEvidenceColumn: false,
        hasCorrectionColumn: false,
        hasResolutionColumn: false,
        error: "",
      };

  return {
    cases: extractColumnValues(sheets.get("cases"), sharedStrings, ["case name"]),
    tnsCases: extractColumnValues(sheets.get("cases"), sharedStrings, ["TNS cases"], false),
    complaints: complaintData.items,
    complaintSnippets: complaintData.snippets,
    complaintLanguages: complaintData.languages,
    complaintsHaveEvidence: complaintData.hasEvidenceColumn,
    complaintsHaveCorrection: complaintData.hasCorrectionColumn,
    complaintsHaveResolution: complaintData.hasResolutionColumn,
    complaintsError: complaintData.error,
    sheets,
    sharedStrings,
  };
}

function extractComplaints(sheetXml, sharedStrings) {
  const rows = [
    ...sheetXml.getElementsByTagNameNS("*", "sheetData")[0]?.getElementsByTagNameNS("*", "row") ||
      [],
  ];
  let headerRowIndex = -1;
  let idColumn;
  let nameColumn;
  let snippetIdColumn;
  let evidenceColumn;
  let correctionColumn;
  let resolutionColumn;
  const languageColumns = new Map();

  for (let rowIndex = 0; rowIndex < rows.length; rowIndex += 1) {
    const columns = new Map();
    for (const cell of rows[rowIndex].getElementsByTagNameNS("*", "c")) {
      const header = normalizeHeader(readCellValue(cell, sharedStrings));
      if (header === "complaint_id") {
        columns.set("id", columnIndexFromReference(cell.getAttribute("r")));
      } else if (header === "complaint_name") {
        columns.set("name", columnIndexFromReference(cell.getAttribute("r")));
      } else if (header === "complaint_snippet_id") {
        columns.set("snippetId", columnIndexFromReference(cell.getAttribute("r")));
      } else if (header === "complaint_evidence") {
        columns.set("evidence", columnIndexFromReference(cell.getAttribute("r")));
      } else if (header === "complaint_correction") {
        columns.set("correction", columnIndexFromReference(cell.getAttribute("r")));
      } else if (header === "complaint_resolution") {
        columns.set("resolution", columnIndexFromReference(cell.getAttribute("r")));
      } else {
        const languageMatch = header.match(/^complaint_snippet_text_([a-z0-9]+)$/);
        if (languageMatch) {
          languageColumns.set(
            languageMatch[1].toUpperCase(),
            columnIndexFromReference(cell.getAttribute("r")),
          );
        }
      }
    }
    if (columns.has("id") && columns.has("name")) {
      headerRowIndex = rowIndex;
      idColumn = columns.get("id");
      nameColumn = columns.get("name");
      snippetIdColumn = columns.get("snippetId");
      evidenceColumn = columns.get("evidence");
      correctionColumn = columns.get("correction");
      resolutionColumn = columns.get("resolution");
      break;
    }
  }

  if (headerRowIndex < 0) {
    return {
      items: [],
      snippets: [],
      languages: [...languageColumns.keys()],
      error:
        'The "Workflow-Complaints" sheet needs "Complaint_ID" and "Complaint_Name" columns.',
    };
  }

  const items = [];
  const snippets = [];
  const ids = new Set();
  for (const row of rows.slice(headerRowIndex + 1)) {
    const values = new Map();
    for (const cell of row.getElementsByTagNameNS("*", "c")) {
      const column = columnIndexFromReference(cell.getAttribute("r"));
      if (
        column === idColumn ||
        column === nameColumn ||
        column === snippetIdColumn ||
        column === evidenceColumn ||
        column === correctionColumn ||
        column === resolutionColumn ||
        [...languageColumns.values()].includes(column)
      ) {
        values.set(column, readCellValue(cell, sharedStrings).trim());
      }
    }
    const id = values.get(idColumn) || "";
    const name = values.get(nameColumn) || "";
    if ((id && !name) || (!id && name)) {
      return {
        items: [],
        snippets: [],
        languages: [...languageColumns.keys()],
        error:
          'Every complaint row in "Workflow-Complaints" must have both an ID and a name.',
      };
    }
    if (id && ids.has(id)) {
      return {
        items: [],
        snippets: [],
        languages: [...languageColumns.keys()],
        error: `The complaint ID "${id}" appears more than once in "Workflow-Complaints".`,
      };
    }
    const snippetId = values.get(snippetIdColumn) || "";
    const evidence = values.get(evidenceColumn) || "";
    const correction = values.get(correctionColumn) || "";
    const resolution = values.get(resolutionColumn) || "";
    const texts = {};
    for (const [language, column] of languageColumns) {
      texts[language] = values.get(column) || "";
    }
    if (snippetId) {
      snippets.push({ id: snippetId, texts });
    }
    if (id) {
      ids.add(id);
      items.push({ id, name, evidence, correction, resolution });
    }
  }

  return {
    items,
    snippets,
    languages: [...languageColumns.keys()],
    hasEvidenceColumn: evidenceColumn !== undefined,
    hasCorrectionColumn: correctionColumn !== undefined,
    hasResolutionColumn: resolutionColumn !== undefined,
    error: "",
  };
}

function extractColumnValues(sheetXml, sharedStrings, headerNames, required = true) {
  const rows = [...sheetXml.getElementsByTagNameNS("*", "sheetData")[0]?.getElementsByTagNameNS("*", "row") || []];
  const normalizedHeaders = new Set(headerNames.map(normalizeHeader));
  let dataColumn;
  let headerRowIndex = -1;

  for (let rowIndex = 0; rowIndex < rows.length; rowIndex += 1) {
    const headerCell = [...rows[rowIndex].getElementsByTagNameNS("*", "c")].find(
      (cell) => normalizedHeaders.has(normalizeHeader(readCellValue(cell, sharedStrings))),
    );

    if (headerCell) {
      dataColumn = columnIndexFromReference(headerCell.getAttribute("r"));
      headerRowIndex = rowIndex;
      break;
    }
  }
  if (dataColumn === undefined) {
    if (!required) {
      return [];
    }
    throw new Error('The "Cases" sheet is missing a "Case name" column.');
  }

  const values = [];
  const seen = new Set();

  for (const row of rows.slice(headerRowIndex + 1)) {
    const valueCell = [...row.getElementsByTagNameNS("*", "c")].find(
      (cell) => columnIndexFromReference(cell.getAttribute("r")) === dataColumn,
    );
    const value = valueCell ? readCellValue(valueCell, sharedStrings).trim() : "";
    const key = value.toLocaleLowerCase();

    if (value && !seen.has(key)) {
      seen.add(key);
      values.push(value);
    }
  }

  if (values.length === 0) {
    if (!required) {
      return [];
    }
    throw new Error('No case names were found below the "Case name" header.');
  }

  return values;
}

function updateCaseMacro(resetWorkflow = true) {
  macroErrors = [];
  subjectErrors = [];
  if (resetWorkflow) {
    clearMacroFields();
  }

  const caseName = caseSelection.value.trim().toLocaleLowerCase();
  if (caseName === window.complaintsWorkflow.caseName) {
    const availableLanguages = repositoryData?.complaintLanguages || [];
    setLanguageOptions(partnerLanguage, availableLanguages);
    setLanguageOptions(transcoLanguage, availableLanguages);
  } else {
    restoreStandardLanguageOptions(partnerLanguage);
    restoreStandardLanguageOptions(transcoLanguage);
  }
  if (caseName === window.tnsReportedByTransco.caseName) {
    dnsEscalationField.hidden = true;
    const tnsCases = repositoryData?.tnsCases || [];
    if (resetWorkflow || !dnsOpeningQuestions.querySelector(".tns-workflow")) {
      window.tnsReportedByTransco.renderWorkflow(dnsOpeningQuestions, tnsCases);
    }
    caseLoadStatus.textContent = tnsCases.length
      ? ""
      : 'The "Cases" sheet needs a non-empty "TNS cases:" column to configure this workflow.';
    updateSuggestedSubjects(null);
    partnerTemplate.value = "";
    transcoTemplate.value = "";
    resolutionField.value = "";
    const errors = [];
    const selectedCause =
      dnsOpeningQuestions.querySelector("#tns-report-cause")?.value || "";
    const flightDelayCause = window.tnsReportedByTransco.isFlightDelayCause(selectedCause);
    const flightDiversionCause =
      window.tnsReportedByTransco.isFlightDiversionCause(selectedCause);
    const flightCancellationCause =
      window.tnsReportedByTransco.isFlightCancellationCause(selectedCause);
    const differentFlightCause =
      window.tnsReportedByTransco.isDifferentFlightCause(selectedCause);
    const paxNotAtMpCause =
      window.tnsReportedByTransco.isPaxNotAtMpCause(selectedCause);
    const paxRejectedServiceCause =
      window.tnsReportedByTransco.isPaxRejectedServiceCause(selectedCause);
    const excessLuggageCause =
      window.tnsReportedByTransco.isExcessLuggageCause(selectedCause);
    const missingAddonCause =
      window.tnsReportedByTransco.isMissingAddonCause(selectedCause);
    const reportValidNo =
      dnsOpeningQuestions.querySelector('input[name="tns-report-valid"][value="No"]')?.checked === true;
    const tnsCommLogsMissing =
      dnsOpeningQuestions.querySelector('input[name="tns-missing-comm-logs"]')?.checked === true;
    const tnsGpsLogsMissing =
      dnsOpeningQuestions.querySelector('input[name="tns-missing-gps-logs"]')?.checked === true;
    const bookingComReservation =
      dnsOpeningQuestions.querySelector('input[name="tns-booking-com-reservation"]')?.checked === true;
    const requestZdc =
      dnsOpeningQuestions.querySelector('input[name="tns-request-zdc"]:checked')?.value === "Yes";
    const resolutionIds = [
      window.tnsReportedByTransco.resolutionId,
      ...(flightDelayCause ? [window.tnsReportedByTransco.flightDelayResolutionId] : []),
      ...(flightDiversionCause
        ? [window.tnsReportedByTransco.flightDiversionResolutionId]
        : []),
      ...(flightCancellationCause
        ? [window.tnsReportedByTransco.flightCancellationResolutionId]
        : []),
      ...(differentFlightCause
        ? [window.tnsReportedByTransco.differentFlightResolutionId]
        : []),
      ...(paxNotAtMpCause ? [window.tnsReportedByTransco.paxNotAtMpResolutionId] : []),
      ...(paxRejectedServiceCause
        ? [
            window.tnsReportedByTransco.paxRejectedServiceResolutionId,
            window.tnsReportedByTransco.paxNotAtMpResolutionId,
          ]
        : []),
      ...(excessLuggageCause
        ? [
            window.tnsReportedByTransco.excessLuggageResolutionId,
            window.tnsReportedByTransco.paxNotAtMpResolutionId,
          ]
        : []),
      ...(missingAddonCause
        ? [
            window.tnsReportedByTransco.missingAddonResolutionId,
            window.tnsReportedByTransco.paxNotAtMpResolutionId,
          ]
        : []),
      ...(paxNotAtMpCause && reportValidNo
        ? [window.tnsReportedByTransco.paxNotAtMpInvalidResolutionId]
        : []),
      ...(flightDelayCause && requestZdc
        ? [window.tnsReportedByTransco.flightDelayZdcResolutionId]
        : []),
    ];
    if (repositoryData) {
      const resolutionTexts = [];
      for (const resolutionId of resolutionIds) {
        const resolutionRow = findResolution(resolutionId);
        if (!resolutionRow) {
          errors.push(`Resolution "${resolutionId}" was not found on the "Resolutions" sheet.`);
          continue;
        }
        const resolutionText = getRowValue(resolutionRow, [
          "resolution_text",
          "resolution_text_eng",
          "resolution",
          "text",
        ]);
        if (resolutionText) {
          resolutionTexts.push(
            resolutionId === window.tnsReportedByTransco.paxNotAtMpInvalidResolutionId
              ? `→ ${resolutionText}`
              : (paxRejectedServiceCause || excessLuggageCause || missingAddonCause) &&
                  resolutionId === window.tnsReportedByTransco.paxNotAtMpResolutionId
                ? `; ${resolutionText}`
              : resolutionText,
          );
        } else {
          errors.push(`Resolution "${resolutionId}" has no English resolution text.`);
        }
      }
      resolutionField.value = resolutionTexts.join(" ").replace(/\s+;/g, ";");
    }
    if (
      flightDelayCause ||
      flightDiversionCause ||
      flightCancellationCause ||
      differentFlightCause
    ) {
      const snippetId = flightDelayCause && requestZdc
        ? window.tnsReportedByTransco.flightDelayZdcPartnerSnippetId
        : flightDiversionCause
          ? window.tnsReportedByTransco.flightDiversionPartnerSnippetId
          : flightCancellationCause
            ? window.tnsReportedByTransco.flightCancellationPartnerSnippetId
            : differentFlightCause
              ? window.tnsReportedByTransco.differentFlightPartnerSnippetId
              : window.tnsReportedByTransco.flightDelayPartnerSnippetId;
      setLocalizedSnippet(
        findSnippet(snippetId, "partner"),
        snippetId,
        partnerLanguage.value,
        partnerTemplate,
        "Partner",
        errors,
      );
      const subjectText = getLocalizedSubject(
        flightDiversionCause
          ? window.tnsReportedByTransco.flightDiversionPartnerSubjectId
          : flightCancellationCause
            ? window.tnsReportedByTransco.flightCancellationPartnerSubjectId
            : differentFlightCause
              ? window.tnsReportedByTransco.differentFlightPartnerSubjectId
              : window.tnsReportedByTransco.flightDelayPartnerSubjectId,
        partnerLanguage.value,
        "Partner",
        errors,
      );
      const journey = journeyCode.value.trim();
      const reference = referenceNumber.value.trim();
      const subjectPrefix = journey
        ? reference
          ? `${reference} | ${journey}`
          : journey
        : "";
      partnerSubject.value = formatSuggestedSubject(subjectPrefix, subjectText);
    }
    if (paxNotAtMpCause) {
      if (reportValidNo) {
        partnerSubject.value = "";
      } else {
        const partnerSnippetIds = [
          window.tnsReportedByTransco.paxNotAtMpPartnerOpeningSnippetId,
          window.tnsReportedByTransco.paxNotAtMpPartnerSnippetId,
        ];
        for (const snippetId of partnerSnippetIds) {
          const snippetTemplate = { value: "" };
          setLocalizedSnippet(
            findSnippet(snippetId, "partner"),
            snippetId,
            partnerLanguage.value,
            snippetTemplate,
            "Partner",
            errors,
          );
          if (snippetTemplate.value) {
            partnerTemplate.value = [partnerTemplate.value, snippetTemplate.value]
              .filter(Boolean)
              .join("\n\n");
          }
        }
        const subjectText = getLocalizedSubject(
          window.tnsReportedByTransco.paxNotAtMpValidPartnerSubjectId,
          partnerLanguage.value,
          "Partner",
          errors,
        );
        const journey = journeyCode.value.trim();
        const reference = referenceNumber.value.trim();
        const subjectPrefix = journey
          ? reference
            ? `${reference} | ${journey}`
            : journey
          : "";
        partnerSubject.value = formatSuggestedSubject(subjectPrefix, subjectText);
      }

      const transcoSnippetIds = [
        window.tnsReportedByTransco.paxNotAtMpTranscoOpeningSnippetId,
        window.tnsReportedByTransco.paxNotAtMpPartnerValidSnippetId,
        ...(!reportValidNo
          ? [window.tnsReportedByTransco.paxNotAtMpValidEvidenceTranscoSnippetId]
          : [window.tnsReportedByTransco.paxNotAtMpInvalidEvidenceTranscoSnippetId]),
        ...(reportValidNo && tnsCommLogsMissing
          ? [window.tnsReportedByTransco.paxNotAtMpCommLogsSnippetId]
          : []),
        ...(reportValidNo && tnsGpsLogsMissing
          ? [window.tnsReportedByTransco.paxNotAtMpGpsLogsSnippetId]
          : []),
        window.tnsReportedByTransco.closingSnippetId,
      ];
      for (const snippetId of transcoSnippetIds) {
        const snippetTemplate = { value: "" };
        setLocalizedSnippet(
          findSnippet(snippetId, "transco"),
          snippetId,
          transcoLanguage.value,
          snippetTemplate,
          "Transco",
          errors,
        );
        if (
          reportValidNo &&
          snippetId === window.tnsReportedByTransco.paxNotAtMpInvalidEvidenceTranscoSnippetId
        ) {
          snippetTemplate.value = snippetTemplate.value.replace(
            /\s+in the next 96 hours\?:/i,
            "",
          );
        }
        if (snippetTemplate.value) {
          transcoTemplate.value = [transcoTemplate.value, snippetTemplate.value]
            .filter(Boolean)
            .join("\n\n");
        }
      }
    }
    if (paxRejectedServiceCause) {
      const snippetId = window.tnsReportedByTransco.paxRejectedServicePartnerSnippetId;
      setLocalizedSnippet(
        findSnippet(snippetId, "partner"),
        snippetId,
        partnerLanguage.value,
        partnerTemplate,
        "Partner",
        errors,
      );
      const subjectText = getLocalizedSubject(
        window.tnsReportedByTransco.paxRejectedServicePartnerSubjectId,
        partnerLanguage.value,
        "Partner",
        errors,
      );
      const journey = journeyCode.value.trim();
      const reference = referenceNumber.value.trim();
      const subjectPrefix = journey
        ? reference
          ? `${reference} | ${journey}`
          : journey
        : "";
      partnerSubject.value = formatSuggestedSubject(subjectPrefix, subjectText);
    }
    if (excessLuggageCause) {
      const snippetId = window.tnsReportedByTransco.excessLuggagePartnerSnippetId;
      setLocalizedSnippet(
        findSnippet(snippetId, "partner"),
        snippetId,
        partnerLanguage.value,
        partnerTemplate,
        "Partner",
        errors,
      );
      const subjectText = getLocalizedSubject(
        window.tnsReportedByTransco.excessLuggagePartnerSubjectId,
        partnerLanguage.value,
        "Partner",
        errors,
      );
      const journey = journeyCode.value.trim();
      const reference = referenceNumber.value.trim();
      const subjectPrefix = journey
        ? reference
          ? `${reference} | ${journey}`
          : journey
        : "";
      partnerSubject.value = formatSuggestedSubject(subjectPrefix, subjectText);
    }
    if (missingAddonCause) {
      const snippetId = window.tnsReportedByTransco.missingAddonPartnerSnippetId;
      setLocalizedSnippet(
        findSnippet(snippetId, "partner"),
        snippetId,
        partnerLanguage.value,
        partnerTemplate,
        "Partner",
        errors,
      );
      const subjectText = getLocalizedSubject(
        window.tnsReportedByTransco.missingAddonPartnerSubjectId,
        partnerLanguage.value,
        "Partner",
        errors,
      );
      const journey = journeyCode.value.trim();
      const reference = referenceNumber.value.trim();
      const subjectPrefix = journey
        ? reference
          ? `${reference} | ${journey}`
          : journey
        : "";
      partnerSubject.value = formatSuggestedSubject(subjectPrefix, subjectText);
    }
    if (bookingComReservation && !(paxNotAtMpCause && reportValidNo)) {
      const snippetId = window.tnsReportedByTransco.bookingComPartnerSnippetId;
      const bookingComTemplate = { value: "" };
      setLocalizedSnippet(
        findSnippet(snippetId, "partner"),
        snippetId,
        partnerLanguage.value,
        bookingComTemplate,
        "Partner",
        errors,
      );
      if (bookingComTemplate.value) {
        partnerTemplate.value = [partnerTemplate.value, bookingComTemplate.value]
          .filter(Boolean)
          .join("\n\n");
      }
    }
    partnerTemplate.value = partnerTemplate.value
      .replace(/\{reference number\}/gi, referenceNumber.value.trim())
      .replace(/\{hours\}/gi, bookingComReservation ? "five" : "three")
      .replace(/\{agent name\}/gi, document.querySelector("#agent-name").value.trim());
    transcoTemplate.value = transcoTemplate.value.replace(
      /\{agent name\}/gi,
      document.querySelector("#agent-name").value.trim(),
    );
    macroErrors = errors;
    renderMacroErrors();
    refreshCopyButtons();
    return;
  }
  if (caseName === window.complaintsWorkflow.caseName) {
    dnsEscalationField.hidden = true;
    caseLoadStatus.textContent = "";
    partnerSubject.value = "";
    if (resetWorkflow || !dnsOpeningQuestions.querySelector(".complaints-workflow")) {
      window.complaintsWorkflow.renderWorkflow(
        dnsOpeningQuestions,
        repositoryData?.complaints ?? null,
        repositoryData?.complaintsError || "",
      );
    }
    transcoSubject.value = "";
    partnerTemplate.value = "";
    transcoTemplate.value = "";
    resolutionField.value = "";
    const complaintStage =
      dnsOpeningQuestions.querySelector('input[name="complaints-stage"]:checked')
        ?.value || "opening";
    if (complaintStage !== "opening") {
      const errors = [];
      if (complaintStage === "closing") {
        const rejectComplaint =
          dnsOpeningQuestions.querySelector(
            'input[name="complaints-reject-complaint"]',
          )?.checked === true;
        const selectedClosingChildren = [
          ...dnsOpeningQuestions.querySelectorAll(
            ".complaints-closing-workflow input[name=\"complaint-selection\"]:checked",
          ),
        ].filter(
          (checkbox) => rejectComplaint && checkbox.value.includes("_"),
        );
        if (selectedClosingChildren.length > 0) {
          const resolutionSnippetId =
            selectedClosingChildren.length === 1
              ? "SA_COMP_RES_SIN"
              : "SA_COMP_RES_PLU";
          resolutionField.value =
            getComplaintSnippetText(resolutionSnippetId, "ENG", errors) || "";
        }
        const partnerOpening = getComplaintSnippetText(
          "SA_OPEN",
          partnerLanguage.value,
          errors,
        );
        const transcoOpening = getComplaintSnippetText(
          "SA_OPEN",
          transcoLanguage.value,
          errors,
        );
        partnerTemplate.value = partnerOpening.replace(
          /\{receptor\}/gi,
          "Partner",
        );
        transcoTemplate.value = transcoOpening.replace(
          /\{receptor\}/gi,
          "Team",
        );
        if (!rejectComplaint) {
          const rejectedComplaintSnippet = getComplaintSnippetText(
            "PART_COMP_ESC_REJECTED",
            partnerLanguage.value,
            errors,
          );
          const transcoThanksSnippet = getComplaintSnippetText(
            "TRAN_COMP_THANKS",
            transcoLanguage.value,
            errors,
          );
          const partnerClosingSnippet = getComplaintSnippetText(
            "SA_CLOS",
            partnerLanguage.value,
            errors,
          );
          const transcoClosingSnippet = getComplaintSnippetText(
            "SA_CLOS",
            transcoLanguage.value,
            errors,
          );
          const agentName = document.querySelector("#agent-name").value.trim();
          partnerTemplate.value = [
            partnerTemplate.value,
            rejectedComplaintSnippet,
            partnerClosingSnippet.replace(/\{agent name\}/gi, agentName),
          ]
            .filter(Boolean)
            .join("\n\n");
          transcoTemplate.value = [
            transcoTemplate.value,
            transcoThanksSnippet,
            transcoClosingSnippet.replace(/\{agent name\}/gi, agentName),
          ]
            .filter(Boolean)
            .join("\n\n");
        } else if (selectedClosingChildren.length > 0) {
          let correctionTotal = 0;
          let correctionTotalIsValid = true;
          const selectedClosingComplaints = selectedClosingChildren
            .map((checkbox) =>
              (repositoryData?.complaints || []).find(
                (complaint) => complaint.id === checkbox.value,
              ),
            )
            .filter(Boolean);
          if (!repositoryData?.complaintsHaveCorrection) {
            errors.push(
              'The "Workflow-Complaints" sheet is missing the "Complaint_Correction" column.',
            );
            correctionTotalIsValid = false;
          } else {
            if (selectedClosingComplaints.length !== selectedClosingChildren.length) {
              errors.push(
                "One or more selected complaints could not be found in the repository.",
              );
              correctionTotalIsValid = false;
            }
            for (const complaint of selectedClosingComplaints) {
              const correction = Number(complaint.correction);
              if (!complaint.correction || !Number.isFinite(correction)) {
                errors.push(
                  `Complaint "${complaint.id}" has no valid Complaint_Correction value.`,
                );
                correctionTotalIsValid = false;
                continue;
              }
              correctionTotal += correction;
            }
          }

          if (correctionTotalIsValid) {
            const escalationStatusId =
              dnsOpeningQuestions.querySelector(
                'input[name="complaints-report-ignored"]',
              )?.checked === true
                ? "TRAN_INSPRO"
                : "TRAN_ESCIGN";
            const escalationStatus = getComplaintSnippetText(
              escalationStatusId,
              transcoLanguage.value,
              errors,
            );
            const escalationResolution = getComplaintSnippetText(
              "TRAN_COMP_ESC_RES",
              transcoLanguage.value,
              errors,
            );
            const correctionPercentage = new Intl.NumberFormat("en", {
              style: "percent",
              maximumFractionDigits: 2,
            }).format(correctionTotal);
            const partnerResolution = getComplaintSnippetText(
              "PART_COMP_RES",
              partnerLanguage.value,
              errors,
            );
            const partnerClosingSnippet = getComplaintSnippetText(
              "SA_CLOS",
              partnerLanguage.value,
              errors,
            );
            const agentName = document.querySelector("#agent-name").value.trim();
            partnerTemplate.value = [
              partnerTemplate.value,
              partnerResolution.replace(
                /\{correction total\}/gi,
                correctionPercentage,
              ),
              partnerClosingSnippet.replace(/\{agent name\}/gi, agentName),
            ]
              .filter(Boolean)
              .join("\n\n");
            if (escalationStatus && escalationResolution) {
              transcoTemplate.value = [
                transcoTemplate.value,
                escalationResolution
                  .replace(
                    /\{(?:escalation status|report status)\}/gi,
                    escalationStatus,
                  )
                  .replace(/\{correction total\}/gi, correctionPercentage),
              ]
                .filter(Boolean)
                .join("\n\n");
            }
          }

          if (selectedClosingChildren.length > 1) {
            const correctionItemSnippet = getComplaintSnippetText(
              "TRAN_CORR_ITEM",
              transcoLanguage.value,
              errors,
            );
            if (!repositoryData?.complaintsHaveResolution) {
              errors.push(
                'The "Workflow-Complaints" sheet is missing the "Complaint_Resolution" column.',
              );
            } else {
              const complaintResolutions = selectedClosingComplaints
                .map((complaint) => {
                  if (!complaint.resolution) {
                    errors.push(
                      `Complaint "${complaint.id}" has no Complaint_Resolution text.`,
                    );
                    return "";
                  }
                  return `- ${complaint.resolution}`;
                })
                .filter(Boolean);
              if (complaintResolutions.length > 0) {
                transcoTemplate.value = [
                  transcoTemplate.value,
                  correctionItemSnippet,
                  complaintResolutions.join("\n"),
                ]
                  .filter(Boolean)
                  .join("\n\n");
              }
            }
          }

          const transcoClosingResolution = getComplaintSnippetText(
            "TRAN_COMP_ES_RES_CLOS",
            transcoLanguage.value,
            errors,
          );
          const transcoClosingSnippet = getComplaintSnippetText(
            "SA_CLOS",
            transcoLanguage.value,
            errors,
          );
          const localizedTranscoClosingSnippet = transcoClosingSnippet.replace(
            /\{agent name\}/gi,
            document.querySelector("#agent-name").value.trim(),
          );
          transcoTemplate.value = [
            transcoTemplate.value,
            transcoClosingResolution,
            localizedTranscoClosingSnippet,
          ]
            .filter(Boolean)
            .join("\n\n");
        }
      }
      macroErrors = errors;
      renderMacroErrors();
      refreshCopyButtons();
      return;
    }
    const errors = [];
    const selectedComplaintCheckboxes = [
      ...dnsOpeningQuestions.querySelectorAll(
        'input[name="complaint-selection"]:checked',
      ),
    ];
    const selectedComplaintRows = selectedComplaintCheckboxes
      .filter((checkbox) => checkbox.value.includes("_"))
      .map((checkbox) =>
        (repositoryData?.complaints || []).find(
          (complaint) => complaint.id === checkbox.value,
        ),
      )
      .filter(Boolean);
    const selectedMvComplaintIds = selectedComplaintRows
      .filter((complaint) => complaint.id.toLocaleUpperCase().endsWith("_MV"))
      .map((complaint) => complaint.id);
    const unverifiableComplaintIds = [
      ...dnsOpeningQuestions.querySelectorAll(
        'input[name="complaint-unverifiable-to-partner"]:checked',
      ),
    ].map((checkbox) => checkbox.value);
    const unverifiableComplaintIdSet = new Set(unverifiableComplaintIds);
    const replaceWithMvUnverifiableTotal =
      selectedMvComplaintIds.length > 0 &&
      selectedComplaintRows.length === selectedMvComplaintIds.length &&
      selectedMvComplaintIds.every((id) => unverifiableComplaintIdSet.has(id));
    const openingSnippet = (repositoryData?.complaintSnippets || []).find(
      (snippet) => snippet.id.toLocaleUpperCase() === "SA_OPEN",
    );
    const selectedComplaints = selectedComplaintCheckboxes.length > 0;
    const withinSlaNo =
      dnsOpeningQuestions.querySelector('input[name="complaints-within-sla"][value="No"]')
        ?.checked === true;
    const slaSnippetId = withinSlaNo ? "SA_SLA_NO" : "SA_SLA_YES";
    if (!openingSnippet) {
      errors.push('Shared complaint snippet "SA_OPEN" was not found.');
    } else {
      const partnerOpening = openingSnippet.texts[partnerLanguage.value] || "";
      const transcoOpening = openingSnippet.texts[transcoLanguage.value] || "";
      if (!partnerOpening) {
        errors.push(
          `Shared complaint snippet "SA_OPEN" has no text for ${partnerLanguage.value}.`,
        );
      } else {
        partnerTemplate.value = partnerOpening.replace(/\{receptor\}/gi, "Partner");
      }
      if (replaceWithMvUnverifiableTotal) {
        transcoTemplate.value = "";
      } else if (!transcoOpening) {
        errors.push(
          `Shared complaint snippet "SA_OPEN" has no text for ${transcoLanguage.value}.`,
        );
      } else {
        transcoTemplate.value = transcoOpening.replace(/\{receptor\}/gi, "Team");
      }
    }
    const slaSnippet = getComplaintSnippetText(
      slaSnippetId,
      partnerLanguage.value,
      errors,
    );
    if (slaSnippet) {
      partnerTemplate.value = [partnerTemplate.value, slaSnippet]
        .filter(Boolean)
        .join("\n\n");
    }
    if (selectedComplaints) {
      const selectedComplaintNames = selectedComplaintCheckboxes
        .filter(
          (checkbox) =>
            checkbox.value.includes("_") &&
            !unverifiableComplaintIdSet.has(checkbox.value),
        )
        .map(
          (checkbox) =>
            (repositoryData?.complaints || []).find(
              (complaint) => complaint.id === checkbox.value,
            )?.name || "",
        )
        .filter(Boolean);
      if (!replaceWithMvUnverifiableTotal) {
        const transcoComplaintSnippet = getComplaintSnippetText(
          "TRAN_COMP",
          transcoLanguage.value,
          errors,
        );
        if (transcoComplaintSnippet) {
          const localizedTranscoComplaintSnippet = transcoComplaintSnippet
            .replace(/\{journey code\}/gi, journeyCode.value.trim())
            .replace(/\{complaint\}/gi, selectedComplaintNames.join(", "));
          transcoTemplate.value = [
            transcoTemplate.value,
            localizedTranscoComplaintSnippet,
          ]
            .filter(Boolean)
            .join("\n\n");
        }
        if (
          selectedMvComplaintIds.some(
            (id) => !unverifiableComplaintIdSet.has(id),
          )
        ) {
          const unverifiedSnippet = getComplaintSnippetText(
            "TRAN_UNVE",
            transcoLanguage.value,
            errors,
          );
          if (unverifiedSnippet) {
            transcoTemplate.value = [
              transcoTemplate.value,
              unverifiedSnippet,
            ]
              .filter(Boolean)
              .join("\n\n");
          }
        }
      }
      const complaintSnippet = getComplaintSnippetText(
        replaceWithMvUnverifiableTotal ? "PART_COMP_UNVE_TOTAL" : "PART_COMP",
        partnerLanguage.value,
        errors,
      );
      if (complaintSnippet) {
        let localizedComplaintSnippet = complaintSnippet;
        if (replaceWithMvUnverifiableTotal) {
          if (!repositoryData?.complaintsHaveEvidence) {
            errors.push(
              'The "Workflow-Complaints" sheet is missing the "Complaint_Evidence" column.',
            );
          } else {
            const complaintEvidence = selectedComplaintRows
              .filter((complaint) =>
                unverifiableComplaintIdSet.has(complaint.id),
              )
              .map((complaint) => {
                if (!complaint.evidence) {
                  errors.push(
                    `Complaint "${complaint.id}" has no Complaint_Evidence text.`,
                  );
                  return "";
                }
                return complaint.evidence;
              })
              .filter(Boolean)
              .join("\n");
            localizedComplaintSnippet = localizedComplaintSnippet.replace(
              /\{customer complaint\}/gi,
              complaintEvidence,
            );
          }
        }
        partnerTemplate.value = [
          partnerTemplate.value,
          localizedComplaintSnippet,
        ]
          .filter(Boolean)
          .join("\n\n");
      }
      if (!replaceWithMvUnverifiableTotal && unverifiableComplaintIds.length > 0) {
        const unverifiableComplaintNames = unverifiableComplaintIds
          .map(
            (id) =>
              (repositoryData?.complaints || []).find(
                (complaint) => complaint.id === id,
              )?.name || "",
          )
          .filter(Boolean);
        const unverifiableSnippet = getComplaintSnippetText(
          "PART_COMP_UNVE",
          partnerLanguage.value,
          errors,
        );
        if (unverifiableSnippet) {
          const localizedUnverifiableSnippet = unverifiableSnippet.replace(
            /\{complaint\}/gi,
            unverifiableComplaintNames.join(", "),
          );
          partnerTemplate.value = [
            partnerTemplate.value,
            localizedUnverifiableSnippet,
          ]
            .filter(Boolean)
            .join("\n\n");
        }

        if (!repositoryData?.complaintsHaveEvidence) {
          errors.push(
            'The "Workflow-Complaints" sheet is missing the "Complaint_Evidence" column.',
          );
        } else {
          const complaintEvidence = unverifiableComplaintIds
            .map((id) => {
              const complaint = (repositoryData?.complaints || []).find(
                (item) => item.id === id,
              );
              if (!complaint?.evidence) {
                errors.push(`Complaint "${id}" has no Complaint_Evidence text.`);
                return "";
              }
              return complaint.evidence;
            })
            .filter(Boolean);
          if (complaintEvidence.length > 0) {
            partnerTemplate.value = [
              partnerTemplate.value,
              complaintEvidence.join("\n"),
            ]
              .filter(Boolean)
              .join("\n\n");
          }
        }
      }
      const closingSnippet = getComplaintSnippetText(
        "SA_CLOS",
        partnerLanguage.value,
        errors,
      );
      if (closingSnippet) {
        const localizedClosingSnippet = closingSnippet.replace(
          /\{agent name\}/gi,
          document.querySelector("#agent-name").value.trim(),
        );
        partnerTemplate.value = [partnerTemplate.value, localizedClosingSnippet]
          .filter(Boolean)
          .join("\n\n");
      }
    }
    const complaintSummary =
      dnsOpeningQuestions
        .querySelector('[name="complaints-summary"]')
        ?.value.trim() || "";
    if (!replaceWithMvUnverifiableTotal && complaintSummary) {
      const additionalComplaintSnippet = getComplaintSnippetText(
        "TRAN_COMP_ADD",
        transcoLanguage.value,
        errors,
      );
      if (additionalComplaintSnippet) {
        transcoTemplate.value = [
          transcoTemplate.value,
          additionalComplaintSnippet.replace(
            /\{(?:customer complaint|passenger text)\}/gi,
            complaintSummary,
          ),
        ]
          .filter(Boolean)
          .join("\n\n");
      }
    }
    if (selectedComplaintRows.length > 0 && !replaceWithMvUnverifiableTotal) {
      const evidenceRequestSnippet = getComplaintSnippetText(
        "TRAN_EVI_REQUEST",
        transcoLanguage.value,
        errors,
      );
      if (evidenceRequestSnippet) {
        transcoTemplate.value = [
          transcoTemplate.value,
          evidenceRequestSnippet,
        ]
          .filter(Boolean)
          .join("\n\n");
      }

      if (!repositoryData?.complaintsHaveEvidence) {
        errors.push(
          'The "Workflow-Complaints" sheet is missing the "Complaint_Evidence" column.',
        );
      } else {
        const complaintEvidence = selectedComplaintRows
          .filter((complaint) => {
            const complaintId = complaint.id.toLocaleUpperCase();
            return (
              !complaintId.endsWith("_MF") &&
              !complaintId.endsWith("_MV")
            );
          })
          .map((complaint) => {
            if (!complaint.evidence) {
              errors.push(
                `Complaint "${complaint.id}" has no Complaint_Evidence text.`,
              );
              return "";
            }
            return complaint.evidence;
          })
          .filter(Boolean);
        if (complaintEvidence.length > 0) {
          transcoTemplate.value = [
            transcoTemplate.value,
            complaintEvidence.join("\n"),
          ]
            .filter(Boolean)
            .join("\n\n");
        }
      }
    }
    if (selectedComplaints && !replaceWithMvUnverifiableTotal) {
      const transcoClosingSnippet = getComplaintSnippetText(
        "SA_CLOS",
        transcoLanguage.value,
        errors,
      );
      if (transcoClosingSnippet) {
        const localizedTranscoClosingSnippet = transcoClosingSnippet.replace(
          /\{agent name\}/gi,
          document.querySelector("#agent-name").value.trim(),
        );
        transcoTemplate.value = [
          transcoTemplate.value,
          localizedTranscoClosingSnippet,
        ]
          .filter(Boolean)
          .join("\n\n");
      }
    }
    if (!partnerLanguage.value || !transcoLanguage.value) {
      errors.push(
        'The "Workflow-Complaints" sheet needs a "Complaint_Snippet_Text_<LANG>" column.',
      );
    }
    macroErrors = errors;
    renderMacroErrors();
    refreshCopyButtons();
    return;
  }
  caseLoadStatus.textContent = "";
  const mapping =
    caseName === window.dnsReportedByPartner.caseName ? window.dnsReportedByPartner : null;

  if (!caseName || !mapping) {
    dnsEscalationField.hidden = true;
    dnsOpeningQuestions.replaceChildren();
    updateSuggestedSubjects(mapping);
    return;
  }

  dnsEscalationField.hidden = false;
  partnerContactReason.textContent = mapping.partnerContactReason;
  transcoContactReason.textContent = mapping.transcoContactReason;
  partnerRequestedType.textContent = "Partner";
  partnerContactDetails.textContent = "";
  transcoContactDetails.textContent = "";
  partnerActionTaken.textContent = "";
  partnerActionReason.textContent = "";
  transcoActionTaken.textContent = "";
  transcoActionReason.textContent = "";
  const closingEvidenceEnough =
    dnsEscalationStatus.value === "Closing" &&
    !dnsOpeningQuestions.querySelector('input[name="closing-evidence-enough"][value="No"]')
      ?.checked;
  const closingJourneyCompleted =
    dnsEscalationStatus.value === "Closing" &&
    dnsOpeningQuestions.querySelector(
      'input[name="closing-journey-completed"][value="Yes"]',
    )?.checked;
  const closingReportIgnored =
    dnsEscalationStatus.value === "Closing" &&
    dnsOpeningQuestions.querySelector(
      'input[name="closing-report-ignored"][value="Yes"]',
    )?.checked;
  const closingTamperedEvidence =
    dnsEscalationStatus.value === "Closing" &&
    dnsOpeningQuestions.querySelector(
      'input[name="closing-tampered-evidence"]',
    )?.checked;
  const closingMtsShuttleService =
    dnsEscalationStatus.value === "Closing" &&
    dnsOpeningQuestions.querySelector(
      'input[name="closing-mts-shuttle-service"]',
    )?.checked;
  const closingUseMtsReplacements = closingMtsShuttleService;
  const closingMtsPortalNotServed =
    dnsEscalationStatus.value === "Closing" &&
    !closingEvidenceEnough &&
    closingMtsShuttleService &&
    dnsOpeningQuestions.querySelector('input[name="closing-mts-portal"][value="No"]')?.checked;
  const deskHostNoPaxBranch =
    dnsEscalationStatus.value === "Opening" &&
    window.dnsReportedByPartner.getDeskHostProvided(dnsOpeningQuestions) &&
    !window.dnsReportedByPartner.getPaxAtMp(dnsOpeningQuestions);
  const transcoTnsNotReportedBranch =
    dnsEscalationStatus.value === "Opening" &&
    (!window.dnsReportedByPartner.getDeskHostProvided(dnsOpeningQuestions) ||
      window.dnsReportedByPartner.getPaxAtMp(dnsOpeningQuestions)) &&
    !window.dnsReportedByPartner.getTranscoReportedTns(dnsOpeningQuestions);
  const transcoTnsReportedBranch =
    dnsEscalationStatus.value === "Opening" &&
    window.dnsReportedByPartner.getTranscoReportedTns(dnsOpeningQuestions);
  const invalidEvidenceBranch =
    transcoTnsReportedBranch && !window.dnsReportedByPartner.getValidEvidence(dnsOpeningQuestions);
  if (deskHostNoPaxBranch) {
    partnerActionTaken.textContent = mapping.deskHostNoPaxActionTaken;
    partnerActionReason.textContent = mapping.deskHostNoPaxActionReason;
    transcoActionTaken.textContent = mapping.deskHostNoPaxActionTaken;
    transcoActionReason.textContent = mapping.deskHostNoPaxActionReason;
  } else if (transcoTnsNotReportedBranch) {
    partnerActionTaken.textContent = mapping.transcoNotReportedActionTaken;
    transcoActionTaken.textContent = mapping.transcoNotReportedActionTaken;
  }
  if (invalidEvidenceBranch) {
    partnerActionTaken.textContent = mapping.invalidEvidencePartnerActionTaken;
    transcoActionTaken.textContent = mapping.invalidEvidenceTranscoActionTaken;
  }
  if (closingEvidenceEnough) {
    const reason = closingJourneyCompleted
      ? mapping.closingJourneyCompletedReason
      : mapping.closingJourneyNotCompletedReason;
    partnerActionTaken.textContent = mapping.closingActionTaken;
    partnerActionReason.textContent = reason;
    transcoActionTaken.textContent = mapping.closingActionTaken;
    transcoActionReason.textContent = reason;
  } else if (dnsEscalationStatus.value === "Closing") {
    const reason = closingTamperedEvidence
      ? mapping.closingTamperedEvidenceReason
      : closingReportIgnored
        ? mapping.closingReportIgnoredReason
        : mapping.closingInsufficientProofReason;
    partnerActionTaken.textContent = mapping.closingInsufficientEvidenceActionTaken;
    partnerActionReason.textContent = reason;
    transcoActionTaken.textContent = mapping.closingInsufficientEvidenceActionTaken;
    transcoActionReason.textContent = reason;
  }
  if (closingMtsPortalNotServed) {
    partnerActionTaken.textContent = mapping.closingMtsPortalActionTaken;
    partnerActionReason.textContent = mapping.closingMtsPortalActionReason;
    transcoActionTaken.textContent = mapping.closingMtsPortalActionTaken;
    transcoActionReason.textContent = mapping.closingMtsPortalActionReason;
  }
  if (dnsEscalationStatus.value === "Ongoing") {
    partnerActionTaken.textContent = "";
    partnerActionReason.textContent = "";
    partnerContactReason.textContent = "";
    partnerContactDetails.textContent = "";
    partnerRequestedType.textContent = "";
    transcoActionTaken.textContent = mapping.ongoingTranscoActionTaken;
    transcoActionReason.textContent = "";
    transcoContactReason.textContent = mapping.transcoContactReason;
    transcoContactDetails.textContent = "";
    if (window.dnsReportedByPartner.getPartnerRequestedUpdate(dnsOpeningQuestions)) {
      partnerRequestedType.textContent = "Partner";
      partnerActionTaken.textContent = mapping.ongoingPartnerActionTaken;
      partnerContactReason.textContent = mapping.ongoingPartnerContactReason;
    }
  }
  updateSuggestedSubjects(mapping);

  if (!repositoryData) {
    return;
  }

  partnerTemplate.value = "";
  transcoTemplate.value = "";
  resolutionField.value = "";
  const errors = [];
  const partnerRow = findSnippet(mapping.partnerSnippetId, "partner");
  const transcoRow = findSnippet(mapping.transcoSnippetId, "transco");
  const resolutionRow = findResolution(mapping.resolutionId);
  const branchResolutionRow = deskHostNoPaxBranch
    ? findResolution(mapping.deskHostNoPaxResolutionId)
    : null;
  const transcoTnsNotReportedResolutionRow = transcoTnsNotReportedBranch
    ? findResolution(mapping.transcoNotReportedResolutionId)
    : null;
  const invalidEvidenceResolutionRow = invalidEvidenceBranch
    ? findResolution(mapping.invalidEvidenceResolutionId)
    : null;

  if (dnsEscalationStatus.value !== "Ongoing") {
    setLocalizedSnippet(
      partnerRow,
      mapping.partnerSnippetId,
      partnerLanguage.value,
      partnerTemplate,
      "Partner",
      errors,
    );
  }
  if (dnsEscalationStatus.value === "Opening") {
    const slaSnippetId = window.dnsReportedByPartner.getWithinSla(dnsOpeningQuestions)
      ? mapping.withinSlaSnippetId
      : mapping.outsideSlaSnippetId;
    const slaRow = findSnippet(slaSnippetId, "partner");
    const slaTemplate = { value: "" };
    setLocalizedSnippet(slaRow, slaSnippetId, partnerLanguage.value, slaTemplate, "Partner", errors);
    if (slaTemplate.value) {
      partnerTemplate.value = [partnerTemplate.value, slaTemplate.value].filter(Boolean).join("\n\n");
    }

    if (window.dnsReportedByPartner.getForceMajeureReported(dnsOpeningQuestions)) {
      const forceMajeureRow = findSnippet(mapping.forceMajeureSnippetId, "partner");
      const forceMajeureTemplate = { value: "" };
      setLocalizedSnippet(
        forceMajeureRow,
        mapping.forceMajeureSnippetId,
        partnerLanguage.value,
        forceMajeureTemplate,
        "Partner",
        errors,
      );
      if (forceMajeureTemplate.value) {
        partnerTemplate.value = [partnerTemplate.value, forceMajeureTemplate.value]
          .filter(Boolean)
          .join("\n\n");
      }
    }

    if (window.dnsReportedByPartner.getDeskHostProvided(dnsOpeningQuestions)) {
      const deskHostPaxAtMp = window.dnsReportedByPartner.getPaxAtMp(dnsOpeningQuestions);
      const deskHostSnippetIds = deskHostPaxAtMp
        ? [mapping.deskHostPaxAtMpSnippetId, mapping.deskHostPaxAtMpFollowupSnippetId]
        : [mapping.deskHostSnippetId];
      for (const snippetId of deskHostSnippetIds) {
        const snippetTemplate = { value: "" };
        setLocalizedSnippet(
          findSnippet(snippetId, "partner"),
          snippetId,
          partnerLanguage.value,
          snippetTemplate,
          "Partner",
          errors,
        );
        if (snippetTemplate.value) {
          partnerTemplate.value = [partnerTemplate.value, snippetTemplate.value]
            .filter(Boolean)
            .join("\n\n");
        }
      }
    } else {
      const deskHostNotProvidedTemplate = { value: "" };
      setLocalizedSnippet(
        findSnippet(mapping.deskHostNotProvidedSnippetId, "partner"),
        mapping.deskHostNotProvidedSnippetId,
        partnerLanguage.value,
        deskHostNotProvidedTemplate,
        "Partner",
        errors,
      );
      if (deskHostNotProvidedTemplate.value) {
        partnerTemplate.value = [partnerTemplate.value, deskHostNotProvidedTemplate.value]
          .filter(Boolean)
          .join("\n\n");
      }
    }

  } else if (
    dnsEscalationStatus.value === "Ongoing" &&
    window.dnsReportedByPartner.getPartnerRequestedUpdate(dnsOpeningQuestions)
  ) {
    setLocalizedSnippet(
      partnerRow,
      mapping.partnerSnippetId,
      partnerLanguage.value,
      partnerTemplate,
      "Partner",
      errors,
    );
    const updateSnippetId = mapping.ongoingPartnerUpdateSnippetId;
    const updateTemplate = { value: "" };
    setLocalizedSnippet(
      findSnippet(updateSnippetId, "partner"),
      updateSnippetId,
      partnerLanguage.value,
      updateTemplate,
      "Partner",
      errors,
    );
    if (updateTemplate.value) {
      partnerTemplate.value = [partnerTemplate.value, updateTemplate.value]
        .filter(Boolean)
        .join("\n\n");
    }
  }
  if (closingEvidenceEnough) {
    const pickupLocation = dnsOpeningQuestions.querySelector(
      'input[name="closing-pickup-location"]:checked',
    )?.value;
    const snippetId = closingJourneyCompleted
      ? pickupLocation === "HUB"
        ? mapping.closingHubSnippetId
        : mapping.closingAccommodationSnippetId
      : pickupLocation === "HUB"
        ? mapping.closingHubJourneyNotCompletedSnippetId
        : mapping.closingAccommodationJourneyNotCompletedSnippetId;
    const snippetTemplate = { value: "" };
    setLocalizedSnippet(
      findSnippet(snippetId, "partner"),
      snippetId,
      partnerLanguage.value,
      snippetTemplate,
      "Partner",
      errors,
    );
    if (snippetTemplate.value) {
      const hubType =
        pickupLocation === "HUB"
          ? dnsOpeningQuestions.querySelector('select[name="closing-hub-type"]')?.value || ""
          : "";
      const localizedSnippet = snippetTemplate.value.replace(/\{HUB\}/gi, hubType);
      partnerTemplate.value = [partnerTemplate.value, localizedSnippet]
        .filter(Boolean)
        .join("\n\n");
    }
  }
  if (dnsEscalationStatus.value === "Closing" && !closingEvidenceEnough) {
    const snippetId = mapping.closingGrantSnippetId;
    const snippetTemplate = { value: "" };
    setLocalizedSnippet(
      findSnippet(snippetId, "partner"),
      snippetId,
      partnerLanguage.value,
      snippetTemplate,
      "Partner",
      errors,
    );
    if (snippetTemplate.value) {
      partnerTemplate.value = [partnerTemplate.value, snippetTemplate.value]
        .filter(Boolean)
        .join("\n\n");
    }
  }
  if (dnsEscalationStatus.value !== "Ongoing") {
    const transcoSnippetId = closingMtsPortalNotServed
      ? mapping.closingMtsPortalSnippetId
      : mapping.transcoSnippetId;
    setLocalizedSnippet(
      closingMtsPortalNotServed
        ? findSnippet(transcoSnippetId, "transco")
        : transcoRow,
      transcoSnippetId,
      transcoLanguage.value,
      transcoTemplate,
      "Transco",
      errors,
    );
    if (closingMtsPortalNotServed && transcoTemplate.value) {
      const agentName = document.querySelector("#agent-name").value.trim();
      if (agentName) {
        transcoTemplate.value = transcoTemplate.value.replace(/\{agent name\}/gi, agentName);
      }
    }
  } else {
    const ongoingTranscoSnippetIds = [
      mapping.transcoSnippetId,
      mapping.ongoingTranscoNoEvidenceSnippetId,
      ...(window.dnsReportedByPartner.getOngoingCommLogsMissing(dnsOpeningQuestions)
        ? [mapping.missingCommLogsSnippetId]
        : []),
      ...(window.dnsReportedByPartner.getOngoingGpsLogsMissing(dnsOpeningQuestions)
        ? [mapping.missingGpsLogsSnippetId]
        : []),
    ];
    for (const snippetId of ongoingTranscoSnippetIds) {
      const snippetTemplate = { value: "" };
      setLocalizedSnippet(
        findSnippet(snippetId, "transco"),
        snippetId,
        transcoLanguage.value,
        snippetTemplate,
        "Transco",
        errors,
      );
      if (snippetTemplate.value) {
        transcoTemplate.value = [transcoTemplate.value, snippetTemplate.value]
          .filter(Boolean)
          .join("\n\n");
      }
    }
  }
  if (deskHostNoPaxBranch || transcoTnsNotReportedBranch || transcoTnsReportedBranch) {
    const transcoBranchSnippetIds = deskHostNoPaxBranch
      ? [mapping.deskHostNoPaxTranscoSnippetId]
      : transcoTnsNotReportedBranch
        ? [mapping.transcoNotReportedSnippetId]
        : [
            window.dnsReportedByPartner.getDesUsed(dnsOpeningQuestions)
              ? mapping.desUsedYesSnippetId
              : mapping.desUsedNoSnippetId,
            window.dnsReportedByPartner.getValidEvidence(dnsOpeningQuestions)
              ? mapping.validEvidenceYesSnippetId
              : mapping.validEvidenceNoSnippetId,
            ...(window.dnsReportedByPartner.getCommLogsMissing(dnsOpeningQuestions)
              ? [mapping.missingCommLogsSnippetId]
              : []),
            ...(window.dnsReportedByPartner.getGpsLogsMissing(dnsOpeningQuestions)
              ? [mapping.missingGpsLogsSnippetId]
              : []),
          ];
    for (const transcoBranchSnippetId of transcoBranchSnippetIds) {
      const transcoBranchRow = findSnippet(transcoBranchSnippetId, "transco");
      const transcoBranchTemplate = { value: "" };
      setLocalizedSnippet(
        transcoBranchRow,
        transcoBranchSnippetId,
        transcoLanguage.value,
        transcoBranchTemplate,
        "Transco",
        errors,
      );
      if (transcoBranchTemplate.value) {
        transcoTemplate.value = [transcoTemplate.value, transcoBranchTemplate.value]
          .filter(Boolean)
          .join("\n\n");
      }
    }
  }
  if (closingEvidenceEnough) {
    const snippetId = mapping.closingEvidenceEnoughSnippetId;
    const snippetTemplate = { value: "" };
    setLocalizedSnippet(
      findSnippet(snippetId, "transco"),
      snippetId,
      transcoLanguage.value,
      snippetTemplate,
      "Transco",
      errors,
    );
    if (snippetTemplate.value) {
      transcoTemplate.value = [transcoTemplate.value, snippetTemplate.value]
        .filter(Boolean)
        .join("\n\n");
    }
  }
  if (
    dnsEscalationStatus.value === "Closing" &&
    !closingEvidenceEnough &&
    !closingMtsPortalNotServed
  ) {
    const snippetId = closingReportIgnored
      ? closingUseMtsReplacements
        ? mapping.closingMtsReportIgnoredYesSnippetId
        : mapping.closingReportIgnoredYesSnippetId
      : closingUseMtsReplacements
        ? mapping.closingMtsReportIgnoredNoSnippetId
        : mapping.closingReportIgnoredNoSnippetId;
    const snippetTemplate = { value: "" };
    setLocalizedSnippet(
      findSnippet(snippetId, "transco"),
      snippetId,
      transcoLanguage.value,
      snippetTemplate,
      "Transco",
      errors,
    );
    if (snippetTemplate.value) {
      transcoTemplate.value = [transcoTemplate.value, snippetTemplate.value]
        .filter(Boolean)
        .join("\n\n");
    }
  }
  const agentName = document.querySelector("#agent-name").value.trim();
  for (const [templateField, language, audience] of [
    [partnerTemplate, partnerLanguage.value, "Partner"],
    [transcoTemplate, transcoLanguage.value, "Transco"],
  ]) {
    if (!templateField.value) {
      continue;
    }
    if (audience === "Transco" && closingMtsPortalNotServed) {
      continue;
    }
    const closingTemplate = { value: "" };
    setLocalizedSnippet(
      findSnippet(mapping.closingSnippetId, audience.toLowerCase()),
      mapping.closingSnippetId,
      language,
      closingTemplate,
      audience,
      errors,
    );
    if (closingTemplate.value) {
      const removeAgentPlaceholder =
        audience === "Transco" &&
        dnsEscalationStatus.value === "Closing" &&
        !closingEvidenceEnough;
      const localizedClosing = agentName && !removeAgentPlaceholder
        ? closingTemplate.value.replace(/\{agent name\}/gi, agentName)
        : closingTemplate.value;
      const currentTemplate = templateField.value.trimEnd();
      if (!currentTemplate.endsWith(localizedClosing.trim())) {
        templateField.value = [currentTemplate, localizedClosing].join("\n\n");
      }
    }
  }
  if (
    dnsEscalationStatus.value === "Closing" &&
    !closingEvidenceEnough &&
    !closingMtsPortalNotServed
  ) {
    transcoTemplate.value = transcoTemplate.value.replace(/\{agent name\}/gi, "");
  }
  const resolutionTexts = [];
  if (dnsEscalationStatus.value !== "Ongoing" && resolutionRow) {
    const resolutionText = getRowValue(resolutionRow, [
      "resolution_text",
      "resolution_text_eng",
      "resolution",
      "text",
    ]);
    if (resolutionText) {
      resolutionTexts.push(resolutionText);
    } else {
      errors.push(`Resolution "${mapping.resolutionId}" has no English resolution text.`);
    }
  } else if (dnsEscalationStatus.value !== "Ongoing") {
    errors.push(`Resolution "${mapping.resolutionId}" was not found on the "Resolutions" sheet.`);
  }

  if (deskHostNoPaxBranch) {
    if (branchResolutionRow) {
      const branchResolutionText = getRowValue(branchResolutionRow, [
        "resolution_text",
        "resolution_text_eng",
        "resolution",
        "text",
      ]);
      if (branchResolutionText) {
        resolutionTexts.push(branchResolutionText);
      } else {
        errors.push(
          `Resolution "${mapping.deskHostNoPaxResolutionId}" has no English resolution text.`,
        );
      }
    } else {
      errors.push(
        `Resolution "${mapping.deskHostNoPaxResolutionId}" was not found on the "Resolutions" sheet.`,
      );
    }
  }
  if (transcoTnsNotReportedBranch) {
    if (transcoTnsNotReportedResolutionRow) {
      const transcoTnsNotReportedResolutionText = getRowValue(
        transcoTnsNotReportedResolutionRow,
        ["resolution_text", "resolution_text_eng", "resolution", "text"],
      );
      if (transcoTnsNotReportedResolutionText) {
        resolutionTexts.push(transcoTnsNotReportedResolutionText);
      } else {
        errors.push(
          `Resolution "${mapping.transcoNotReportedResolutionId}" has no English resolution text.`,
        );
      }
    } else {
      errors.push(
        `Resolution "${mapping.transcoNotReportedResolutionId}" was not found on the "Resolutions" sheet.`,
      );
    }
  }
  if (invalidEvidenceBranch) {
    if (invalidEvidenceResolutionRow) {
      const invalidEvidenceResolutionText = getRowValue(invalidEvidenceResolutionRow, [
        "resolution_text",
        "resolution_text_eng",
        "resolution",
        "text",
      ]);
      if (invalidEvidenceResolutionText) {
        resolutionTexts.push(invalidEvidenceResolutionText);
      } else {
        errors.push(
          `Resolution "${mapping.invalidEvidenceResolutionId}" has no English resolution text.`,
        );
      }
    } else {
      errors.push(
        `Resolution "${mapping.invalidEvidenceResolutionId}" was not found on the "Resolutions" sheet.`,
      );
    }
  }
  if (closingEvidenceEnough) {
    const resolutionId = mapping.closingEvidenceEnoughResolutionId;
    const resolutionRow = findResolution(resolutionId);
    if (resolutionRow) {
      const resolutionText = getRowValue(resolutionRow, [
        "resolution_text",
        "resolution_text_eng",
        "resolution",
        "text",
      ]);
      if (resolutionText) {
        resolutionTexts.push(resolutionText);
      } else {
        errors.push(`Resolution "${resolutionId}" has no English resolution text.`);
      }
    } else {
      errors.push(`Resolution "${resolutionId}" was not found on the "Resolutions" sheet.`);
    }
  }
  if (closingMtsPortalNotServed) {
    const resolutionId = mapping.closingMtsPortalResolutionId;
    const resolutionRow = findResolution(resolutionId);
    if (resolutionRow) {
      const resolutionText = getRowValue(resolutionRow, [
        "resolution_text",
        "resolution_text_eng",
        "resolution",
        "text",
      ]);
      if (resolutionText) {
        resolutionTexts.push(resolutionText);
      } else {
        errors.push(`Resolution "${resolutionId}" has no English resolution text.`);
      }
    } else {
      errors.push(`Resolution "${resolutionId}" was not found on the "Resolutions" sheet.`);
    }
  } else if (dnsEscalationStatus.value === "Closing") {
    const resolutionId = closingEvidenceEnough
      ? closingJourneyCompleted
        ? mapping.closingJourneyCompletedYesResolutionId
        : mapping.closingJourneyCompletedNoResolutionId
      : closingTamperedEvidence
        ? closingUseMtsReplacements
          ? mapping.closingMtsTamperedEvidenceResolutionId
          : mapping.closingTamperedEvidenceResolutionId
        : closingUseMtsReplacements
          ? closingReportIgnored
            ? mapping.closingMtsReportIgnoredYesResolutionId
            : mapping.closingMtsReportIgnoredNoResolutionId
          : closingReportIgnored
            ? mapping.closingReportIgnoredYesResolutionId
            : mapping.closingReportIgnoredNoResolutionId;
    const journeyResolutionRow = findResolution(resolutionId);
    if (journeyResolutionRow) {
      const resolutionText = getRowValue(journeyResolutionRow, [
        "resolution_text",
        "resolution_text_eng",
        "resolution",
        "text",
      ]);
      if (resolutionText) {
        resolutionTexts.push(resolutionText);
      } else {
        errors.push(`Resolution "${resolutionId}" has no English resolution text.`);
      }
    } else {
      errors.push(`Resolution "${resolutionId}" was not found on the "Resolutions" sheet.`);
    }
  }
  const resolutionText = resolutionTexts.join(" ");
  resolutionField.value = resolutionText
    .replace(/\s*\{FM\}\s*/gi, " ")
    .replace(/\s{2,}/g, " ")
    .trim();

  macroErrors = errors;
  renderMacroErrors();

  refreshCopyButtons();
}

function clearMacroFields() {
  macroErrors = [];
  subjectErrors = [];
  partnerTemplate.value = "";
  transcoTemplate.value = "";
  resolutionField.value = "";
  partnerActionTaken.textContent = "";
  partnerActionReason.textContent = "";
  transcoActionTaken.textContent = "";
  transcoActionReason.textContent = "";
  partnerContactReason.textContent = "";
  transcoContactReason.textContent = "";
  partnerContactDetails.textContent = "";
  transcoContactDetails.textContent = "";
  partnerRequestedType.textContent = "Partner";
  dnsEscalationField.hidden = true;
  dnsEscalationStatus.value = "";
  window.dnsReportedByPartner.renderWorkflow(dnsOpeningQuestions, "");
  macroLoadStatus.textContent = "";
  refreshCopyButtons();
}

function updateSuggestedSubjects(
  mapping =
    caseSelection.value.trim().toLocaleLowerCase() === window.dnsReportedByPartner.caseName
      ? window.dnsReportedByPartner
      : null,
) {
  const journey = journeyCode.value.trim();
  const reference = referenceNumber.value.trim();
  transcoSubject.value = "";
  if (
    mapping &&
    ["Ongoing", "Closing"].includes(dnsEscalationStatus.value)
  ) {
    partnerSubject.value = "";
    subjectErrors = [];
    renderMacroErrors();
    refreshCopyButtons();
    return;
  }
  const partnerPrefix = journey ? (reference ? `${reference} | ${journey}` : journey) : "";
  let partnerText = "";
  const errors = [];

  if (mapping && repositoryData) {
    partnerText = getLocalizedSubject(
      mapping.partnerSubjectId,
      partnerLanguage.value,
      "Partner",
      errors,
    );
  }

  partnerSubject.value = formatSuggestedSubject(
    partnerPrefix,
    partnerText,
  );

  subjectErrors = errors;
  renderMacroErrors();

  refreshCopyButtons();
}

function formatSuggestedSubject(prefix, localizedText) {
  if (prefix && localizedText) {
    return `${prefix} | ${localizedText}`;
  }
  if (prefix) {
    return `${prefix} |`;
  }
  return localizedText;
}

function renderMacroErrors() {
  macroLoadStatus.textContent = [...new Set([...subjectErrors, ...macroErrors])].join(" ");
}

function getComplaintSnippetText(snippetId, language, errors) {
  const snippet = (repositoryData?.complaintSnippets || []).find(
    (candidate) => candidate.id.toLocaleUpperCase() === snippetId,
  );
  if (!snippet) {
    errors.push(`Complaint snippet "${snippetId}" was not found.`);
    return "";
  }

  const text = snippet.texts[language] || "";
  if (!text) {
    errors.push(`Complaint snippet "${snippetId}" has no text for ${language}.`);
    return "";
  }

  return text;
}

function getLocalizedSubject(subjectId, language, audience, errors) {
  const subjectSheet = repositoryData.sheets.get("subjects - templates");
  if (!subjectSheet) {
    errors.push('The repository does not contain a "Subjects - Templates" sheet.');
    return "";
  }

  const subjectRow = findRowById(
    subjectSheet,
    repositoryData.sharedStrings,
    "subject_id",
    subjectId,
  );
  if (!subjectRow) {
    errors.push(`Subject "${subjectId}" was not found on the "Subjects - Templates" sheet.`);
    return "";
  }

  const text = getRowValue(subjectRow, [`subject_text_${language.toLowerCase()}`]);
  if (!text) {
    errors.push(`The ${audience} subject "${subjectId}" has no text for ${language}.`);
  }
  return text;
}

function findSnippet(snippetId, audience) {
  const sheetNames =
    audience === "partner"
      ? ["template - partner", "opening - partner", "templates - general"]
      : ["template - transco", "opening - transco", "templates - general"];

  for (const sheetName of sheetNames) {
    const sheet = repositoryData.sheets.get(sheetName);
    if (!sheet) {
      continue;
    }

    const row = findRowById(sheet, repositoryData.sharedStrings, "snippet_id", snippetId);
    if (row) {
      return row;
    }
  }

  return null;
}

function findResolution(resolutionId) {
  const resolutionsSheet = repositoryData.sheets.get("resolutions");
  if (!resolutionsSheet) {
    return null;
  }

  return findRowById(resolutionsSheet, repositoryData.sharedStrings, "resolution_id", resolutionId);
}

function findRowById(sheetXml, sharedStrings, idHeader, id) {
  const rows = rowsForHeader(sheetXml, sharedStrings, [idHeader]);
  const normalizeId = (value) => value.trim().replace(/\|+$/, "").toLowerCase();
  return rows.find((row) => normalizeId(getRowValue(row, [idHeader])) === normalizeId(id)) || null;
}

function rowsForHeader(sheetXml, sharedStrings, headerNames) {
  const rows = [...sheetXml.getElementsByTagNameNS("*", "sheetData")[0]?.getElementsByTagNameNS("*", "row") || []];
  const normalizedHeaders = new Set(headerNames.map(normalizeHeader));
  let headers;
  let headerRowIndex = -1;

  for (let rowIndex = 0; rowIndex < rows.length; rowIndex += 1) {
    const headerCells = [...rows[rowIndex].getElementsByTagNameNS("*", "c")];
    const rowHeaders = new Map();

    for (const cell of headerCells) {
      const header = readCellValue(cell, sharedStrings).trim();
      if (normalizedHeaders.has(normalizeHeader(header))) {
        const column = columnIndexFromReference(cell.getAttribute("r"));
        rowHeaders.set(normalizeHeader(header), column);
      }
    }

    if ([...normalizedHeaders].some((header) => rowHeaders.has(header))) {
      headers = new Map();
      for (const cell of headerCells) {
        const header = normalizeHeader(readCellValue(cell, sharedStrings));
        if (header) {
          headers.set(columnIndexFromReference(cell.getAttribute("r")), header);
        }
      }
      headerRowIndex = rowIndex;
      break;
    }
  }

  if (!headers) {
    return [];
  }

  return rows.slice(headerRowIndex + 1).map((row) => {
    const values = {};
    for (const cell of row.getElementsByTagNameNS("*", "c")) {
      const header = headers.get(columnIndexFromReference(cell.getAttribute("r")));
      if (header) {
        values[header] = readCellValue(cell, sharedStrings).trim();
      }
    }
    return values;
  });
}

function getRowValue(row, headerNames) {
  for (const name of headerNames) {
    const value = row[normalizeHeader(name)];
    if (value !== undefined) {
      return value;
    }
  }
  return "";
}

function setLocalizedSnippet(row, snippetId, language, templateField, audience, errors) {
  if (!row) {
    const sheetName = audience === "Partner" ? "Template - Partner" : "Template - Transco";
    errors.push(`Snippet "${snippetId}" was not found on the "${sheetName}" sheet.`);
    return;
  }

  const snippetText = getRowValue(row, [`snippet_text_${language.toLowerCase()}`]);
  if (!snippetText) {
    errors.push(`The ${audience} snippet has no text for ${language}.`);
    return;
  }

  templateField.value = snippetText.replace(/\{journey code\}/gi, journeyCode.value.trim());
}

function normalizeHeader(value) {
  return value.trim().toLowerCase().replace(/:\s*$/, "").replace(/\s+/g, " ");
}

function readCellValue(cell, sharedStrings) {
  const type = cell.getAttribute("t");

  if (type === "inlineStr") {
    return [...cell.getElementsByTagNameNS("*", "t")].map((node) => node.textContent).join("");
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

  return value;
}

function parseSharedStrings(xmlDocument) {
  return [...xmlDocument.getElementsByTagNameNS("*", "si")].map((item) =>
    [...item.getElementsByTagNameNS("*", "t")].map((node) => node.textContent).join(""),
  );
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

function resolveWorkbookPath(target) {
  const segments = target.startsWith("/") ? [] : ["xl"];

  for (const segment of target.replace(/^\/+/, "").split("/")) {
    if (segment === "..") {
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
  if (view.byteLength < 22) {
    throw new Error("The selected file is not a valid .xlsx workbook.");
  }

  const endOfCentralDirectory = findEndOfCentralDirectory(view);
  const entryCount = view.getUint16(endOfCentralDirectory + 10, true);
  const centralDirectoryOffset = view.getUint32(endOfCentralDirectory + 16, true);
  const entries = new Map();
  const decoder = new TextDecoder();
  let cursor = centralDirectoryOffset;

  for (let index = 0; index < entryCount; index += 1) {
    if (view.getUint32(cursor, true) !== 0x02014b50) {
      throw new Error("The repository file has an invalid ZIP directory.");
    }

    const flags = view.getUint16(cursor + 8, true);
    const compression = view.getUint16(cursor + 10, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const fileNameLength = view.getUint16(cursor + 28, true);
    const extraLength = view.getUint16(cursor + 30, true);
    const commentLength = view.getUint16(cursor + 32, true);
    const localHeaderOffset = view.getUint32(cursor + 42, true);
    const nameStart = cursor + 46;
    const name = decoder.decode(bytes.subarray(nameStart, nameStart + fileNameLength));

    if (flags & 1) {
      throw new Error("Password-protected repository files are not supported.");
    }
    if (compressedSize === 0xffffffff || localHeaderOffset === 0xffffffff) {
      throw new Error("This ZIP64 repository file is not supported.");
    }

    entries.set(name, { bytes, compression, compressedSize, localHeaderOffset });
    cursor = nameStart + fileNameLength + extraLength + commentLength;
  }

  return entries;
}

function findEndOfCentralDirectory(view) {
  const minimumOffset = Math.max(0, view.byteLength - 22 - 0xffff);
  for (let offset = view.byteLength - 22; offset >= minimumOffset; offset -= 1) {
    if (view.getUint32(offset, true) === 0x06054b50) {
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
        throw new Error("This multi-disk or ZIP64 repository file is not supported.");
      }

      return offset;
    }
  }

  throw new Error("The selected file is not a valid .xlsx workbook.");
}

async function readZipEntry(entry) {
  const view = new DataView(entry.bytes.buffer);
  const offset = entry.localHeaderOffset;

  if (view.getUint32(offset, true) !== 0x04034b50) {
    throw new Error("The repository workbook contains an invalid ZIP entry.");
  }

  const fileNameLength = view.getUint16(offset + 26, true);
  const extraLength = view.getUint16(offset + 28, true);
  const dataStart = offset + 30 + fileNameLength + extraLength;
  const compressedData = entry.bytes.subarray(dataStart, dataStart + entry.compressedSize);

  if (entry.compression === 0) {
    return compressedData;
  }
  if (entry.compression !== 8) {
    throw new Error(`The repository uses an unsupported ZIP compression method (${entry.compression}).`);
  }

  try {
    const stream = new Blob([compressedData]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  } catch (error) {
    throw new Error("Could not decompress the repository workbook.", { cause: error });
  }
}

const copyStatus = document.querySelector("#copy-status");
const copyButtons = [...document.querySelectorAll(".copy-button")];

copyButtons.forEach((button) => {
  const field = document.getElementById(button.dataset.copyTarget);

  field.addEventListener("input", refreshCopyButtons);

  button.addEventListener("click", async () => {
    try {
      await copyText(field.value);
      button.classList.add("is-copied");
      copyStatus.textContent = `${button.getAttribute("aria-label")} copied.`;
      window.setTimeout(() => button.classList.remove("is-copied"), 1200);
    } catch {
      copyStatus.textContent = "Could not copy the text. Select it and copy manually.";
    }
  });
});

function refreshCopyButtons() {
  for (const button of document.querySelectorAll(".copy-button")) {
    const field = document.getElementById(button.dataset.copyTarget);
    button.disabled = field.value.length === 0;
  }
}

async function copyText(text) {
  let clipboardError;

  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch (error) {
      clipboardError = error;
    }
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
    throw clipboardError || new Error("Clipboard access is unavailable.");
  }
}
