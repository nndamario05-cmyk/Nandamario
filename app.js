const STORAGE_KEY = "personal-docs-profile-draft-v1";
const DATA_URL = "./data.json";

const elements = {
  profileName: document.querySelector("#profile-name"),
  profileRole: document.querySelector("#profile-role"),
  profileLocation: document.querySelector("#profile-location"),
  profileSummary: document.querySelector("#profile-summary"),
  profileId: document.querySelector("#profile-id"),
  avatar: document.querySelector("#avatar"),
  availability: document.querySelector("#availability"),
  updatedAt: document.querySelector("#updated-at"),
  instagramLink: document.querySelector("#instagram-link"),
  socialMediaLabel: document.querySelector("#social-media-label"),
  copyEmail: document.querySelector("#copy-email"),
  educationCount: document.querySelector("#education-count"),
  experienceCount: document.querySelector("#experience-count"),
  notesCount: document.querySelector("#notes-count"),
  skillsCount: document.querySelector("#skills-count"),
  searchInput: document.querySelector("#search-input"),
  categoryFilters: document.querySelector("#category-filters"),
  tagFilters: document.querySelector("#tag-filters"),
  educationList: document.querySelector("#education-list"),
  experienceList: document.querySelector("#experience-list"),
  notesList: document.querySelector("#notes-list"),
  educationSectionCount: document.querySelector("#education-section-count"),
  experienceSectionCount: document.querySelector("#experience-section-count"),
  notesSectionCount: document.querySelector("#notes-section-count"),
  recordTotal: document.querySelector("#record-total"),
  allFilterCount: document.querySelector("#all-filter-count"),
  emptyState: document.querySelector("#empty-state"),
  clearFilters: document.querySelector("#clear-filters"),
  managerModal: document.querySelector("#manager-modal"),
  managerTabs: document.querySelectorAll(".manager-tab"),
  managerListLabel: document.querySelector("#manager-list-label"),
  managerItemList: document.querySelector("#manager-item-list"),
  form: document.querySelector("#item-form"),
  formPlaceholder: document.querySelector("#form-placeholder"),
  formContent: document.querySelector("#form-content"),
  draftStatus: document.querySelector("#draft-status"),
  modalNotice: document.querySelector("#modal-notice"),
  toast: document.querySelector("#toast"),
  importFile: document.querySelector("#import-file")
};

let sourceData;
let data;
let activeCategory = "all";
let activeTag = "";
let managerType = "education";
let selectedId = null;
let toastTimer;
let noticeTimer;

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function normalizeData(value) {
  if (!value || typeof value !== "object" || !value.profile ||
      !Array.isArray(value.education) || !Array.isArray(value.experience) ||
      !Array.isArray(value.notes) || !Array.isArray(value.skills)) {
    throw new Error("The JSON must include profile, education, experience, notes, and skills.");
  }
  const profile = value.profile;
  for (const key of ["name", "role", "location", "summary", "email", "availability"]) {
    if (typeof profile[key] !== "string") throw new Error(`Profile field "${key}" must be a string.`);
  }
  if (profile.instagram !== undefined && typeof profile.instagram !== "string") {
    throw new Error('Profile field "instagram" must be a string.');
  }
  if (profile.avatar !== undefined && typeof profile.avatar !== "string") {
    throw new Error('Profile field "avatar" must be a string.');
  }
  for (const collection of ["education", "experience", "notes"]) {
    value[collection].forEach((item, index) => {
      if (!item || typeof item.id !== "string" || typeof item.title !== "string") {
        throw new Error(`Each ${collection} item needs a string id and title (item ${index + 1}).`);
      }
    });
    value[collection] = value[collection].filter(item => {
      const textFields = [
        item.title, item.degree, item.organization, item.institution, item.issuer,
        item.period, item.focus, item.gpa, item.notes, item.summary, item.body,
        item.description, item.image
      ];
      const hasText = textFields.some(field => typeof field === "string" && field.trim());
      const hasListContent = ["tags", "stack", "impact"].some(key =>
        Array.isArray(item[key]) && item[key].some(entry => typeof entry === "string" && entry.trim())
      );
      return hasText || hasListContent;
    });
  }
  return value;
}

async function initialize() {
  try {
    const response = await fetch(DATA_URL, { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`Could not load ${DATA_URL} (HTTP ${response.status}).`);
    }

    sourceData = normalizeData(await response.json());
    const savedDraft = localStorage.getItem(STORAGE_KEY);
    data = savedDraft ? normalizeData(JSON.parse(savedDraft)) : clone(sourceData);
    render();
    if (savedDraft) setText(elements.draftStatus, "DRAFT SAVED LOCALLY");
  } catch (error) {
    console.error("Profile data initialization failed:", error);
    document.querySelector("#profile-name").textContent = "Profile data unavailable";
    showToast(`${error.message} Run this page through a local web server.`, true);
  }
}

function text(value, fallback = "") {
  return typeof value === "string" ? value : fallback;
}

function setText(element, value) {
  element.textContent = value;
}

function renderProfile() {
  const profile = data.profile;
  setText(elements.profileName, profile.name);
  setText(elements.profileRole, profile.role);
  setText(elements.profileLocation, profile.location.toUpperCase());
  setText(elements.profileSummary, profile.summary);
  setText(elements.profileId, `ID: ${text(profile.id, "PROFILE-001")}`);
  const initials = profile.name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join("").toUpperCase();
  setText(elements.avatar, initials);
  if (profile.avatar) {
    const image = document.createElement("img");
    image.className = "avatar-image";
    image.alt = "";
    image.src = profile.avatar;
    image.addEventListener("error", () => {
      console.error(`Could not load profile photo: ${profile.avatar}`);
      setText(elements.avatar, initials);
    }, { once: true });
    elements.avatar.replaceChildren(image);
  }
  setText(elements.availability, profile.availability.toUpperCase());
  const hasInstagram = Boolean(profile.instagram);
  elements.instagramLink.hidden = !hasInstagram;
  elements.socialMediaLabel.hidden = !hasInstagram;
  if (hasInstagram) {
    elements.instagramLink.href = profile.instagram;
    elements.instagramLink.setAttribute("aria-label", `Visit ${profile.name}'s Instagram profile`);
  } else {
    elements.instagramLink.removeAttribute("href");
  }
  const updated = data.updatedAt ? new Date(data.updatedAt) : null;
  setText(elements.updatedAt, updated && !Number.isNaN(updated.getTime())
    ? `UPDATED ${updated.toISOString().slice(0, 10)}`
    : "SOURCE DATA");
  setText(elements.educationCount, String(data.education.length).padStart(2, "0"));
  setText(elements.experienceCount, String(data.experience.length).padStart(2, "0"));
  setText(elements.notesCount, String(data.notes.length).padStart(2, "0"));
  setText(elements.skillsCount, String(data.skills.length).padStart(2, "0"));
}

function allRecords() {
  return [
    ...data.education.map(item => ({ ...item, category: "education" })),
    ...data.experience.map(item => ({ ...item, category: "experience" })),
    ...data.notes.map(item => ({ ...item, category: "notes" }))
  ];
}

function searchableText(item) {
  return [
    item.title, item.organization, item.institution, item.period, item.degree, item.focus,
    item.gpa, item.notes, item.summary, item.body, item.issuer, item.image,
    ...(Array.isArray(item.tags) ? item.tags : []),
    ...(Array.isArray(item.stack) ? item.stack : []),
    ...(Array.isArray(item.impact) ? item.impact : [])
  ].filter(Boolean).join(" ").toLowerCase();
}

function renderTagFilters(records) {
  const tags = [...new Set(records.flatMap(item => [
    ...(Array.isArray(item.tags) ? item.tags : []),
    ...(Array.isArray(item.stack) ? item.stack : [])
  ]))].sort((a, b) => a.localeCompare(b));
  elements.tagFilters.replaceChildren();
  tags.forEach(tag => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `tag-pill${activeTag === tag ? " selected" : ""}`;
    button.textContent = `#${tag}`;
    button.setAttribute("aria-pressed", String(activeTag === tag));
    button.addEventListener("click", () => {
      activeTag = activeTag === tag ? "" : tag;
      renderRecords();
    });
    elements.tagFilters.append(button);
  });
}

function createCard(item) {
  const card = document.createElement("article");
  card.className = "record-card";
  card.dataset.tags = [
    ...(Array.isArray(item.tags) ? item.tags : []),
    ...(Array.isArray(item.stack) ? item.stack : [])
  ].join(" ");

  const top = document.createElement("div");
  top.className = "record-card-top";
  const titleWrap = document.createElement("div");
  const title = document.createElement("h4");
  title.className = "record-title";
  const titleText = text(item.title, text(item.degree, "Untitled"));
  const emphasizedPhrases = ["Knowledge Sharing", "Thermoelectric"];
let remainingText = titleText;

while (remainingText) {
  const match = emphasizedPhrases
    .map(phrase => ({ phrase, index: remainingText.indexOf(phrase) }))
    .filter(result => result.index >= 0)
    .sort((a, b) => a.index - b.index)[0];

  if (!match) {
    title.append(document.createTextNode(remainingText));
    break;
  }

  if (match.index > 0) {
    title.append(document.createTextNode(remainingText.slice(0, match.index)));
  }

  const emphasis = document.createElement("em");
  emphasis.textContent = match.phrase;
  title.append(emphasis);
  remainingText = remainingText.slice(match.index + match.phrase.length);
}
  titleWrap.append(title);
  const org = text(item.organization, text(item.institution, text(item.issuer, "")));
  if (org) {
    const organization = document.createElement("div");
    organization.className = "record-org";
    organization.textContent = org;
    titleWrap.append(organization);
  }
  top.append(titleWrap);
  if (item.period) {
    const period = document.createElement("span");
    period.className = "record-period";
    period.textContent = item.period;
    top.append(period);
  }
  card.append(top);

  if (item.category === "notes" && text(item.image)) {
    const imageLink = document.createElement("a");
    imageLink.className = "certificate-image-link";
    imageLink.href = item.image;
    imageLink.target = "_blank";
    imageLink.rel = "noopener noreferrer";
    imageLink.setAttribute("aria-label", `Open certificate image: ${text(item.title, "Untitled certificate")}`);
    const image = document.createElement("img");
    image.className = "certificate-image";
    image.src = item.image;
    image.alt = `Certificate: ${text(item.title, "Untitled")}`;
    image.loading = "lazy";
    imageLink.append(image);
    card.append(imageLink);
  }

  const detailValue = item.focus ? `FOCUS · ${item.focus}` :
    item.gpa ? `GPA · ${item.gpa}` : text(item.summary, text(item.body, text(item.notes)));
  if (detailValue) {
    const detail = document.createElement("p");
    detail.className = "record-detail";
    detail.textContent = detailValue;
    card.append(detail);
  }
  if (Array.isArray(item.impact) && item.impact.length) {
    const bullets = document.createElement("ul");
    bullets.className = "record-bullets";
    item.impact.forEach(point => {
      const li = document.createElement("li");
      li.textContent = point;
      bullets.append(li);
    });
    card.append(bullets);
  }
  const tags = [...new Set([...(item.tags || []), ...(item.stack || [])])];
  if (tags.length) {
    const tagWrap = document.createElement("div");
    tagWrap.className = "record-tags";
    tags.forEach(tag => {
      const span = document.createElement("span");
      span.className = "record-tag";
      span.textContent = `#${tag}`;
      tagWrap.append(span);
    });
    card.append(tagWrap);
  }
  return card;
}


function renderRecords() {
  const records = allRecords();
  const query = elements.searchInput.value.trim().toLowerCase();
  renderTagFilters(records);
  const filtered = records.filter(item => {
    const categoryMatches = activeCategory === "all" || item.category === activeCategory;
    const tagMatches = !activeTag || [...(item.tags || []), ...(item.stack || [])].includes(activeTag);
    return categoryMatches && tagMatches && (!query || searchableText(item).includes(query));
  });
  const grouped = {
    education: filtered.filter(item => item.category === "education"),
    experience: filtered.filter(item => item.category === "experience"),
    notes: filtered.filter(item => item.category === "notes")
  };
  const collections = [
    ["education", elements.educationList, elements.educationSectionCount],
    ["experience", elements.experienceList, elements.experienceSectionCount],
    ["notes", elements.notesList, elements.notesSectionCount]
  ];
  collections.forEach(([category, container, counter]) => {
    container.replaceChildren(...grouped[category].map(createCard));
    setText(counter, String(grouped[category].length).padStart(2, "0"));
    container.closest(".record-section").hidden = grouped[category].length === 0;
  });
  setText(elements.recordTotal, `${filtered.length} RECORD${filtered.length === 1 ? "" : "S"}`);
  setText(elements.allFilterCount, String(records.length));
  elements.emptyState.hidden = filtered.length !== 0;
}

function render() {
  renderProfile();
  renderRecords();
}

function showToast(message, isError = false) {
  elements.toast.textContent = message;
  elements.toast.classList.toggle("error", isError);
  elements.toast.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => elements.toast.classList.remove("visible"), 3500);
}

function showModalNotice(message, isError = false) {
  elements.modalNotice.textContent = message;
  elements.modalNotice.classList.toggle("error", isError);
  elements.modalNotice.classList.add("visible");
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => elements.modalNotice.classList.remove("visible"), 3000);
}

function persistDraft() {
  data.updatedAt = new Date().toISOString();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  setText(elements.draftStatus, "CHANGES ACTIVE");
  render();
}

function openManager() {
  elements.managerModal.hidden = false;
  document.body.style.overflow = "hidden";
  renderManager();
  document.querySelector("#close-manager").focus();
}

function closeManager() {
  elements.managerModal.hidden = true;
  document.body.style.overflow = "";
  document.querySelector("#open-manager").focus();
}

function currentItems() {
  return data[managerType];
}

function renderManager() {
  elements.managerTabs.forEach(tab => {
    const active = tab.dataset.managerType === managerType;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-selected", String(active));
  });
  setText(elements.managerListLabel, `${managerType.toUpperCase()} RECORDS`);
  elements.managerItemList.replaceChildren();
  if (!currentItems().length) {
    const empty = document.createElement("div");
    empty.className = "manager-empty";
    empty.textContent = "No records yet. Create one to add it to your profile.";
    elements.managerItemList.append(empty);
  }
  currentItems().forEach(item => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `manager-item${selectedId === item.id ? " active" : ""}`;
    button.addEventListener("click", () => {
      selectedId = item.id;
      renderManager();
    });
    const title = document.createElement("strong");
    title.textContent = item.title || item.degree || "Untitled";
    const subtitle = document.createElement("span");
    subtitle.textContent = item.organization || item.institution || item.period || "NO PERIOD";
    button.append(title, subtitle);
    elements.managerItemList.append(button);
  });
  const selected = currentItems().find(item => item.id === selectedId);
  if (selected) renderItemForm(selected);
  else {
    elements.formContent.replaceChildren();
    elements.formContent.hidden = true;
    elements.formPlaceholder.hidden = false;
  }
}

function field(label, name, value, options = {}) {
  const wrapper = document.createElement("div");
  wrapper.className = `form-field${options.full ? " full" : ""}`;
  const labelElement = document.createElement("label");
  labelElement.htmlFor = `edit-${name}`;
  labelElement.textContent = label;
  const input = options.multiline ? document.createElement("textarea") : document.createElement("input");
  input.id = `edit-${name}`;
  input.name = name;
  input.value = value;
  if (options.multiline) input.rows = options.rows || 3;
  else input.type = "text";
  if (options.placeholder) input.placeholder = options.placeholder;
  wrapper.append(labelElement, input);
  return wrapper;
}

function renderItemForm(item) {
  elements.formPlaceholder.hidden = true;
  elements.formContent.hidden = false;
  elements.formContent.replaceChildren();
  elements.formContent.append(field("TITLE / DEGREE", "title", item.title || item.degree || ""));
  const organizationLabel = managerType === "education" ? "INSTITUTION" :
    managerType === "notes" ? "ISSUER / INSTITUTION" : "ORGANIZATION";
  elements.formContent.append(field(organizationLabel, "organization", item.organization || item.institution || item.issuer || ""));
  elements.formContent.append(field("PERIOD", "period", item.period || "", { placeholder: "2022 — Present" }));
  if (managerType === "education") {
    elements.formContent.append(field("GPA", "gpa", item.gpa || "", { placeholder: "3.9 / 4.0" }));
    elements.formContent.append(field("FOCUS", "focus", item.focus || ""));
    elements.formContent.append(field("NOTES", "notes", item.notes || "", { full: true, multiline: true }));
    elements.formContent.append(field("TAGS (comma separated)", "tags", (item.tags || []).join(", "), { full: true }));
  } else if (managerType === "notes") {
    elements.formContent.append(field("CERTIFICATE IMAGE (path or URL)", "image", item.image || "", { placeholder: "./certificate-name.jpg", full: true }));
    elements.formContent.append(field("DESCRIPTION", "summary", item.summary || item.description || "", { full: true, multiline: true, rows: 4 }));
    elements.formContent.append(field("TAGS (comma separated)", "tags", (item.tags || []).join(", "), { full: true }));
  } else {
    elements.formContent.append(field("STACK / TAGS (comma separated)", "tags", (item.stack || item.tags || []).join(", "), { full: true }));
    elements.formContent.append(field("IMPACT (one item per line)", "impact", (item.impact || []).join("\n"), { full: true, multiline: true, rows: 5 }));
  }
  const actions = document.createElement("div");
  actions.className = "form-actions";
  const deleteButton = document.createElement("button");
  deleteButton.type = "button";
  deleteButton.className = "button delete-button";
  deleteButton.textContent = "Delete record";
  deleteButton.addEventListener("click", () => deleteRecord(item.id));
  const saveButton = document.createElement("button");
  saveButton.type = "submit";
  saveButton.className = "button save-button";
  saveButton.textContent = "Save changes";
  actions.append(deleteButton, saveButton);
  elements.formContent.append(actions);
}

function createNewItem() {
  const item = {
    id: `${managerType}-${Date.now().toString(36)}`,
    title: "",
    organization: "",
    period: "",
    tags: []
  };
  if (managerType === "education") Object.assign(item, { gpa: "", focus: "", notes: [] });
  else if (managerType === "notes") Object.assign(item, { issuer: "", summary: "", image: "", tags: [] });
  else Object.assign(item, { stack: [], impact: [] });
  data[managerType].unshift(item);
  selectedId = item.id;
  persistDraft();
  renderManager();
  document.querySelector("#edit-title").focus();
}

function deleteRecord(id) {
  const index = currentItems().findIndex(item => item.id === id);
  if (index < 0) return;
  currentItems().splice(index, 1);
  selectedId = null;
  persistDraft();
  renderManager();
  showModalNotice("Record deleted from your local draft.");
}

function saveCurrentForm(event) {
  event.preventDefault();
  const item = currentItems().find(entry => entry.id === selectedId);
  if (!item) return;
  const values = Object.fromEntries(new FormData(elements.form).entries());
  const title = String(values.title || "").trim();
  if (!title) {
    showModalNotice("Add a title before saving this record.", true);
    document.querySelector("#edit-title").focus();
    return;
  }
  item.title = title;
  item.period = String(values.period || "").trim();
  if (managerType === "education") {
    item.degree = title;
    item.institution = String(values.organization || "").trim();
    item.gpa = String(values.gpa || "").trim();
    item.focus = String(values.focus || "").trim();
    item.notes = String(values.notes || "").trim();
    item.tags = parseList(values.tags);
    delete item.organization;
  } else if (managerType === "notes") {
    item.issuer = String(values.organization || "").trim();
    item.summary = String(values.summary || "").trim();
    item.image = String(values.image || "").trim();
    item.tags = parseList(values.tags);
    delete item.organization;
    delete item.institution;
  } else {
    item.organization = String(values.organization || "").trim();
    item.stack = parseList(values.tags);
    item.impact = String(values.impact || "").split(/\r?\n/).map(value => value.trim()).filter(Boolean);
  }
  persistDraft();
  renderManager();
  showModalNotice("Record saved to your local draft.");
}

function parseList(value) {
  return String(value || "").split(",").map(part => part.trim()).filter(Boolean);
}

function exportData() {
  const blob = new Blob([`${JSON.stringify(data, null, 2)}\n`], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "data.json";
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showModalNotice("Updated data.json exported.");
}

async function importData(file) {
  try {
    const imported = normalizeData(JSON.parse(await file.text()));
    data = clone(imported);
    persistDraft();
    managerType = "education";
    selectedId = null;
    renderManager();
    showModalNotice("JSON imported and saved as your local draft.");
  } catch (error) {
    console.error("Could not import profile data:", error);
    showModalNotice(`Import failed: ${error.message}`, true);
  } finally {
    elements.importFile.value = "";
  }
}

async function resetData() {
  try {
    const response = await fetch(DATA_URL, { cache: "no-store" });
    if (!response.ok) throw new Error(`Could not reload ${DATA_URL} (HTTP ${response.status}).`);
    sourceData = normalizeData(await response.json());
    data = clone(sourceData);
    localStorage.removeItem(STORAGE_KEY);
    managerType = "education";
    selectedId = null;
    render();
    renderManager();
    setText(elements.draftStatus, "USING SOURCE DATA");
    showModalNotice("Local draft cleared; restored ./data.json.");
  } catch (error) {
    console.error("Could not reset to source data:", error);
    showModalNotice(`Reset failed: ${error.message}`, true);
  }
}

elements.categoryFilters.addEventListener("click", event => {
  const button = event.target.closest("[data-category]");
  if (!button) return;
  activeCategory = button.dataset.category;
  activeTag = "";
  elements.categoryFilters.querySelectorAll(".filter-pill").forEach(pill => {
    pill.classList.toggle("selected", pill === button);
    pill.setAttribute("aria-pressed", String(pill === button));
  });
  renderRecords();
});
elements.searchInput.addEventListener("input", renderRecords);
elements.clearFilters.addEventListener("click", () => {
  elements.searchInput.value = "";
  activeCategory = "all";
  activeTag = "";
  elements.categoryFilters.querySelectorAll(".filter-pill").forEach(pill => {
    const selected = pill.dataset.category === "all";
    pill.classList.toggle("selected", selected);
    pill.setAttribute("aria-pressed", String(selected));
  });
  renderRecords();
});
document.querySelector("#open-manager").addEventListener("click", openManager);
document.querySelector("#close-manager").addEventListener("click", closeManager);
document.querySelector("#cancel-manager").addEventListener("click", closeManager);
elements.managerModal.addEventListener("click", event => {
  if (event.target === elements.managerModal) closeManager();
});
document.addEventListener("keydown", event => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    elements.searchInput.focus();
  }
  if (event.key === "Escape" && !elements.managerModal.hidden) closeManager();
});
elements.managerTabs.forEach(tab => tab.addEventListener("click", () => {
  managerType = tab.dataset.managerType;
  selectedId = null;
  renderManager();
}));
document.querySelector("#add-item").addEventListener("click", createNewItem);
elements.form.addEventListener("submit", saveCurrentForm);
document.querySelector("#export-data").addEventListener("click", exportData);
document.querySelector("#import-data").addEventListener("click", () => elements.importFile.click());
elements.importFile.addEventListener("change", event => {
  if (event.target.files && event.target.files[0]) importData(event.target.files[0]);
});
document.querySelector("#reset-data").addEventListener("click", resetData);
elements.copyEmail.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(data.profile.email);
    showToast("Email address copied to clipboard.");
  } catch (error) {
    console.error("Could not copy the email address:", error);
    showToast("Clipboard access failed. Please copy the email address manually.", true);
  }
});

document.querySelectorAll(".nav-link").forEach(link => link.addEventListener("click", () => {
  document.querySelectorAll(".nav-link").forEach(item => item.classList.toggle("active", item === link));
}));

initialize();
