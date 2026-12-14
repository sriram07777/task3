/**
 * InternHub - Responsive Internship Board (Frontend)
 * Connects to the InternHub Node.js/Vercel Backend API for internships,
 * statistics, applications, and contact messages, while preserving localStorage bookmarks.
 */

(function () {
  "use strict";

  const isLocalHost =
    window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";

  // Update the production URL below if your Vercel backend uses a different subdomain
  const API_BASE_URL = window.INTERNHUB_API_URL || (
    isLocalHost ? "http://localhost:5000" : "https://internship-back.vercel.app"
  );

  const STORAGE_KEYS = {
    saved: "internhub_saved_ids",
    applied: "internhub_applied_ids",
  };
  const REQUIRED_FIELDS = [
    "id",
    "title",
    "company",
    "domain",
    "location",
    "duration",
    "stipend",
    "workMode",
    "description",
  ];

  // Application State
  const state = {
    internships: [],
    searchQuery: "",
    selectedDomain: "all",
    selectedWorkMode: "all",
    showSavedOnly: false,
    savedIds: new Set(),
    appliedIds: new Set(),
    activeInternshipId: null,
    lastFocusedElement: null,
  };

  // Cached DOM Elements
  const dom = {
    menuToggle: document.getElementById("menu-toggle"),
    primaryNav: document.getElementById("primary-navigation"),
    heroSearchForm: document.getElementById("hero-search-form"),
    searchInput: document.getElementById("search-input"),
    domainFilter: document.getElementById("domain-filter"),
    workModeButtons: document.querySelectorAll("[data-work-mode]"),
    savedFilterBtn: document.getElementById("saved-filter-btn"),
    savedCount: document.getElementById("saved-count"),
    resetFiltersBtn: document.getElementById("reset-filters-btn"),
    emptyResetBtn: document.getElementById("empty-reset-btn"),
    retryBtn: document.getElementById("retry-btn"),
    statTotal: document.getElementById("stat-total"),
    statCompanies: document.getElementById("stat-companies"),
    statDomains: document.getElementById("stat-domains"),
    resultsStatus: document.getElementById("results-status"),
    loadingState: document.getElementById("loading-state"),
    errorState: document.getElementById("error-state"),
    errorMessage: document.getElementById("error-message"),
    emptyState: document.getElementById("empty-state"),
    emptySubtext: document.getElementById("empty-subtext"),
    internshipList: document.getElementById("internship-list"),
    cardTemplate: document.getElementById("internship-card-template"),
    applyModal: document.getElementById("apply-modal"),
    applyModalTitle: document.getElementById("apply-modal-title"),
    applyModalSubtitle: document.getElementById("apply-modal-subtitle"),
    modalRoleSummary: document.getElementById("modal-role-summary"),
    closeModalBtn: document.getElementById("close-modal-btn"),
    cancelApplyBtn: document.getElementById("cancel-apply-btn"),
    applyForm: document.getElementById("apply-form"),
    applicantName: document.getElementById("applicant-name"),
    applicantEmail: document.getElementById("applicant-email"),
    applicantPortfolio: document.getElementById("applicant-portfolio"),
    applicantNote: document.getElementById("applicant-note"),
    applyFormStatus: document.getElementById("apply-form-status"),
    submitApplyBtn: document.getElementById("submit-apply-btn"),
    contactForm: document.getElementById("contact-form"),
    contactName: document.getElementById("contact-name"),
    contactEmail: document.getElementById("contact-email"),
    contactMessage: document.getElementById("contact-message"),
    contactSubmitBtn: document.getElementById("contact-submit-btn"),
    contactStatus: document.getElementById("contact-status"),
  };

  /* ========================================================================
     Storage Helpers
     ======================================================================== */
  function readIdSetFromStorage(key) {
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) return new Set();
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return new Set();
      return new Set(parsed.filter((item) => typeof item === "string" && item.trim() !== ""));
    } catch (_error) {
      return new Set();
    }
  }

  function saveIdSetToStorage(key, idSet) {
    try {
      window.localStorage.setItem(key, JSON.stringify(Array.from(idSet)));
    } catch (_error) {
      // Ignore storage quota or privacy mode errors gracefully
    }
  }

  /* ========================================================================
     Data Validation & Backend Loading
     ======================================================================== */
  function isValidInternship(record) {
    if (!record || typeof record !== "object") return false;
    return REQUIRED_FIELDS.every((field) => {
      const value = record[field];
      return typeof value === "string" && value.trim().length > 0;
    });
  }

  function validateInternships(data) {
    const records = Array.isArray(data) ? data : data && data.internships;
    if (!Array.isArray(records)) {
      throw new Error("Internship dataset format is invalid.");
    }
    const validRecords = records.filter(isValidInternship);
    if (validRecords.length === 0) {
      throw new Error("No valid internship records were found in the dataset.");
    }
    return validRecords;
  }

  function setViewState(viewName, customErrorText) {
    dom.loadingState.hidden = viewName !== "loading";
    dom.errorState.hidden = viewName !== "error";
    dom.emptyState.hidden = viewName !== "empty";
    dom.internshipList.hidden = viewName !== "list";

    if (viewName === "error" && customErrorText) {
      dom.errorMessage.textContent = customErrorText;
    }
  }

  async function loadInternships() {
    setViewState("loading");
    dom.resultsStatus.textContent = "Loading internships...";

    try {
      const response = await fetch(`${API_BASE_URL}/api/internships`, { cache: "no-store" });
      if (!response.ok) {
        throw new Error(`Server responded with status ${response.status}.`);
      }

      const rawData = await response.json();
      state.internships = validateInternships(rawData);

      updateStatistics(state.internships);
      updateSavedBadge();
      renderInternships();
    } catch (error) {
      updateStatistics([]);
      setViewState(
        "error",
        `Unable to reach the backend API (${error.message}). Make sure the backend server at ${API_BASE_URL} is running and retry.`
      );
      dom.resultsStatus.textContent = "Error loading internships.";
    }
  }

  /* ========================================================================
     Statistics & Filtering
     ======================================================================== */
  function updateStatistics(records) {
    if (!Array.isArray(records) || records.length === 0) {
      dom.statTotal.textContent = "0";
      dom.statCompanies.textContent = "0";
      dom.statDomains.textContent = "0";
      return;
    }

    const uniqueCompanies = new Set(records.map((item) => item.company.trim()));
    const uniqueDomains = new Set(records.map((item) => item.domain.trim()));

    dom.statTotal.textContent = String(records.length);
    dom.statCompanies.textContent = String(uniqueCompanies.size);
    dom.statDomains.textContent = String(uniqueDomains.size);
  }

  function getFilteredInternships() {
    const query = state.searchQuery.trim().toLowerCase();

    return state.internships.filter((item) => {
      const matchesQuery =
        query === "" ||
        item.title.toLowerCase().includes(query) ||
        item.company.toLowerCase().includes(query);

      const matchesDomain =
        state.selectedDomain === "all" || item.domain === state.selectedDomain;

      const matchesWorkMode =
        state.selectedWorkMode === "all" || item.workMode === state.selectedWorkMode;

      const matchesSaved = !state.showSavedOnly || state.savedIds.has(item.id);

      return matchesQuery && matchesDomain && matchesWorkMode && matchesSaved;
    });
  }

  /* ========================================================================
     Safe DOM Card Rendering (No unsafe innerHTML)
     ======================================================================== */
  function createInternshipCard(internship) {
    const fragment = dom.cardTemplate.content.cloneNode(true);
    const listItem = fragment.querySelector(".internship-item");
    const domainBadge = fragment.querySelector('[data-field="domain"]');
    const modeBadge = fragment.querySelector('[data-field="workMode"]');
    const titleEl = fragment.querySelector('[data-field="title"]');
    const companyEl = fragment.querySelector('[data-field="company"]');
    const descriptionEl = fragment.querySelector('[data-field="description"]');
    const locationEl = fragment.querySelector('[data-field="location"]');
    const durationEl = fragment.querySelector('[data-field="duration"]');
    const stipendEl = fragment.querySelector('[data-field="stipend"]');
    const applyBtn = fragment.querySelector('[data-action="apply"]');
    const saveBtn = fragment.querySelector('[data-action="save"]');
    const saveLabel = fragment.querySelector(".save-btn-label");

    listItem.dataset.id = internship.id;
    domainBadge.textContent = internship.domain;
    modeBadge.textContent = internship.workMode;
    modeBadge.dataset.mode = internship.workMode;

    titleEl.textContent = internship.title;
    companyEl.textContent = internship.company;
    descriptionEl.textContent = internship.description;
    locationEl.textContent = internship.location;
    durationEl.textContent = internship.duration;
    stipendEl.textContent = internship.stipend;

    const isSaved = state.savedIds.has(internship.id);
    saveBtn.dataset.id = internship.id;
    saveBtn.setAttribute("aria-pressed", String(isSaved));
    saveBtn.setAttribute(
      "aria-label",
      isSaved
        ? `Remove ${internship.title} at ${internship.company} from saved internships`
        : `Save ${internship.title} at ${internship.company}`
    );
    saveLabel.textContent = isSaved ? "Saved" : "Save Internship";

    const isApplied = state.appliedIds.has(internship.id);
    applyBtn.dataset.id = internship.id;
    applyBtn.textContent = isApplied ? "Applied" : "Apply Now";
    if (isApplied) {
      applyBtn.classList.add("is-applied");
    }
    applyBtn.setAttribute(
      "aria-label",
      isApplied
        ? `View or update application for ${internship.title} at ${internship.company}`
        : `Apply now for ${internship.title} at ${internship.company}`
    );

    return fragment;
  }

  function updateResultsStatus(filteredCount) {
    const totalCount = state.internships.length;
    if (state.showSavedOnly) {
      dom.resultsStatus.textContent = `Showing ${filteredCount} saved internship${filteredCount === 1 ? "" : "s"} (out of ${totalCount} total).`;
      return;
    }
    dom.resultsStatus.textContent = `Showing ${filteredCount} of ${totalCount} internship${totalCount === 1 ? "" : "s"}.`;
  }

  function renderInternships() {
    if (state.internships.length === 0) return;

    const filtered = getFilteredInternships();
    updateResultsStatus(filtered.length);

    if (filtered.length === 0) {
      dom.internshipList.replaceChildren();
      dom.emptySubtext.textContent = state.showSavedOnly
        ? "You have no saved internships matching the current filters. Save an internship or reset filters to browse all roles."
        : "Adjust your search keywords, domain, or work mode filters to see more results.";
      setViewState("empty");
      return;
    }

    const fragment = document.createDocumentFragment();
    filtered.forEach((internship) => {
      fragment.appendChild(createInternshipCard(internship));
    });

    dom.internshipList.replaceChildren(fragment);
    setViewState("list");
  }

  function updateSavedBadge() {
    dom.savedCount.textContent = String(state.savedIds.size);
  }

  /* ========================================================================
     Filter & Card Actions
     ======================================================================== */
  function setActiveWorkMode(mode) {
    state.selectedWorkMode = mode;
    dom.workModeButtons.forEach((button) => {
      const isMatch = button.dataset.workMode === mode;
      button.classList.toggle("is-active", isMatch);
      button.setAttribute("aria-pressed", String(isMatch));
    });
    renderInternships();
  }

  function toggleSavedFilter() {
    state.showSavedOnly = !state.showSavedOnly;
    dom.savedFilterBtn.setAttribute("aria-pressed", String(state.showSavedOnly));
    renderInternships();
  }

  function resetAllFilters() {
    state.searchQuery = "";
    state.selectedDomain = "all";
    state.selectedWorkMode = "all";
    state.showSavedOnly = false;

    dom.searchInput.value = "";
    dom.domainFilter.value = "all";
    dom.savedFilterBtn.setAttribute("aria-pressed", "false");

    dom.workModeButtons.forEach((button) => {
      const isAll = button.dataset.workMode === "all";
      button.classList.toggle("is-active", isAll);
      button.setAttribute("aria-pressed", String(isAll));
    });

    renderInternships();
  }

  function toggleSaveInternship(internshipId) {
    if (state.savedIds.has(internshipId)) {
      state.savedIds.delete(internshipId);
    } else {
      state.savedIds.add(internshipId);
    }

    saveIdSetToStorage(STORAGE_KEYS.saved, state.savedIds);
    updateSavedBadge();
    renderInternships();
  }

  /* ========================================================================
     Accessible Apply Modal
     ======================================================================== */
  function buildModalSummaryBadges(internship) {
    const summaryItems = [
      internship.domain,
      internship.workMode,
      internship.location,
      internship.duration,
      internship.stipend,
    ];

    const fragment = document.createDocumentFragment();
    summaryItems.forEach((text) => {
      const pill = document.createElement("span");
      pill.className = "badge badge-domain";
      pill.textContent = text;
      fragment.appendChild(pill);
    });
    return fragment;
  }

  function openApplyModal(internshipId, triggerElement) {
    const internship = state.internships.find((item) => item.id === internshipId);
    if (!internship) return;

    state.activeInternshipId = internshipId;
    state.lastFocusedElement = triggerElement || document.activeElement;

    dom.applyModalTitle.textContent = internship.title;
    dom.applyModalSubtitle.textContent = internship.company;
    dom.modalRoleSummary.replaceChildren(buildModalSummaryBadges(internship));

    dom.applyForm.reset();
    dom.applyFormStatus.textContent = "";
    dom.applyFormStatus.className = "form-status";

    if (state.appliedIds.has(internshipId)) {
      dom.applyFormStatus.textContent =
        "You have already submitted an application for this internship. You may submit updated details below.";
      dom.applyFormStatus.classList.add("is-success");
      dom.submitApplyBtn.textContent = "Update Application";
    } else {
      dom.submitApplyBtn.textContent = "Submit Application";
    }

    if (typeof dom.applyModal.showModal === "function") {
      dom.applyModal.showModal();
    } else {
      dom.applyModal.setAttribute("open", "");
    }
    dom.applicantName.focus();
  }

  function closeApplyModal() {
    if (typeof dom.applyModal.close === "function" && dom.applyModal.open) {
      dom.applyModal.close();
    } else {
      dom.applyModal.removeAttribute("open");
    }

    if (state.lastFocusedElement && typeof state.lastFocusedElement.focus === "function") {
      state.lastFocusedElement.focus();
    }
    state.activeInternshipId = null;
  }

  function isValidEmail(value) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  }

  function isValidHttpUrl(value) {
    try {
      const parsed = new URL(value);
      return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch (_error) {
      return false;
    }
  }

  async function handleApplySubmit(event) {
    event.preventDefault();

    const fullName = dom.applicantName.value.trim();
    const email = dom.applicantEmail.value.trim();
    const portfolio = dom.applicantPortfolio.value.trim();
    const note = dom.applicantNote.value.trim();

    if (fullName.length < 2) {
      setFormStatus(dom.applyFormStatus, "Please enter your full name (at least 2 characters).", false);
      dom.applicantName.focus();
      return;
    }

    if (!isValidEmail(email)) {
      setFormStatus(dom.applyFormStatus, "Please enter a valid email address.", false);
      dom.applicantEmail.focus();
      return;
    }

    if (!isValidHttpUrl(portfolio)) {
      setFormStatus(
        dom.applyFormStatus,
        "Please enter a valid portfolio or resume URL starting with http:// or https://.",
        false
      );
      dom.applicantPortfolio.focus();
      return;
    }

    if (note.length < 10) {
      setFormStatus(
        dom.applyFormStatus,
        "Please write a brief note (at least 10 characters) about your interest.",
        false
      );
      dom.applicantNote.focus();
      return;
    }

    if (!state.activeInternshipId) return;

    dom.submitApplyBtn.disabled = true;
    const previousLabel = dom.submitApplyBtn.textContent;
    dom.submitApplyBtn.textContent = "Submitting...";

    try {
      const response = await fetch(`${API_BASE_URL}/api/applications`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          internshipId: state.activeInternshipId,
          applicantName: fullName,
          applicantEmail: email,
          applicantPortfolio: portfolio,
          applicantNote: note,
        }),
      });

      const payload = await response.json();
      if (!response.ok || !payload.success) {
        throw new Error(payload.error || "Unable to submit application.");
      }

      state.appliedIds.add(state.activeInternshipId);
      saveIdSetToStorage(STORAGE_KEYS.applied, state.appliedIds);
      renderInternships();

      setFormStatus(
        dom.applyFormStatus,
        payload.message || `Application submitted successfully for ${fullName}!`,
        true
      );
      dom.submitApplyBtn.textContent = "Update Application";
    } catch (error) {
      setFormStatus(dom.applyFormStatus, error.message || "Submission failed. Please try again.", false);
      dom.submitApplyBtn.textContent = previousLabel;
    } finally {
      dom.submitApplyBtn.disabled = false;
    }
  }

  function setFormStatus(element, message, isSuccess) {
    element.textContent = message;
    element.classList.remove("is-success", "is-error");
    element.classList.add(isSuccess ? "is-success" : "is-error");
  }

  /* ========================================================================
     Contact Form & Mobile Navigation
     ======================================================================== */
  async function handleContactSubmit(event) {
    event.preventDefault();

    const name = dom.contactName.value.trim();
    const email = dom.contactEmail.value.trim();
    const message = dom.contactMessage.value.trim();

    if (name.length < 2) {
      setFormStatus(dom.contactStatus, "Please enter your full name.", false);
      dom.contactName.focus();
      return;
    }

    if (!isValidEmail(email)) {
      setFormStatus(dom.contactStatus, "Please enter a valid email address.", false);
      dom.contactEmail.focus();
      return;
    }

    if (message.length < 10) {
      setFormStatus(dom.contactStatus, "Please enter a message of at least 10 characters.", false);
      dom.contactMessage.focus();
      return;
    }

    dom.contactSubmitBtn.disabled = true;
    const previousLabel = dom.contactSubmitBtn.textContent;
    dom.contactSubmitBtn.textContent = "Sending...";

    try {
      const response = await fetch(`${API_BASE_URL}/api/contact`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, message }),
      });

      const payload = await response.json();
      if (!response.ok || !payload.success) {
        throw new Error(payload.error || "Unable to send your message.");
      }

      dom.contactForm.reset();
      setFormStatus(
        dom.contactStatus,
        payload.message || `Thank you, ${name}! Your message has been received by the InternHub team.`,
        true
      );
    } catch (error) {
      setFormStatus(dom.contactStatus, error.message || "Failed to send message. Please try again.", false);
    } finally {
      dom.contactSubmitBtn.disabled = false;
      dom.contactSubmitBtn.textContent = previousLabel;
    }
  }

  function setMobileMenuOpen(isOpen) {
    dom.primaryNav.classList.toggle("is-open", isOpen);
    dom.menuToggle.setAttribute("aria-expanded", String(isOpen));
  }

  /* ========================================================================
     Event Binding & Initialization
     ======================================================================== */
  function bindEvents() {
    // Mobile menu toggle
    dom.menuToggle.addEventListener("click", () => {
      const currentlyOpen = dom.menuToggle.getAttribute("aria-expanded") === "true";
      setMobileMenuOpen(!currentlyOpen);
    });

    // Close mobile menu when selecting a navigation link
    dom.primaryNav.addEventListener("click", (event) => {
      if (event.target.closest("a.nav-link")) {
        setMobileMenuOpen(false);
      }
    });

    // Close mobile menu on Escape
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && dom.primaryNav.classList.contains("is-open")) {
        setMobileMenuOpen(false);
        dom.menuToggle.focus();
      }
    });

    // Dynamic search input
    dom.searchInput.addEventListener("input", (event) => {
      state.searchQuery = event.target.value;
      renderInternships();
    });

    // Domain dropdown filter
    dom.domainFilter.addEventListener("change", (event) => {
      state.selectedDomain = event.target.value;
      renderInternships();
    });

    // Hero search form submit scrolls smoothly to listings and applies filters
    dom.heroSearchForm.addEventListener("submit", (event) => {
      event.preventDefault();
      state.searchQuery = dom.searchInput.value;
      state.selectedDomain = dom.domainFilter.value;
      renderInternships();
      document.getElementById("internships").scrollIntoView({ behavior: "smooth" });
    });

    // Work mode filter buttons
    dom.workModeButtons.forEach((button) => {
      button.addEventListener("click", () => {
        setActiveWorkMode(button.dataset.workMode);
      });
    });

    // Saved filter toggle
    dom.savedFilterBtn.addEventListener("click", toggleSavedFilter);

    // Reset filter buttons (toolbar & empty state)
    dom.resetFiltersBtn.addEventListener("click", resetAllFilters);
    dom.emptyResetBtn.addEventListener("click", resetAllFilters);

    // Retry loading from backend
    dom.retryBtn.addEventListener("click", loadInternships);

    // Card button delegation (Apply Now & Save Internship)
    dom.internshipList.addEventListener("click", (event) => {
      const actionButton = event.target.closest("button[data-action]");
      if (!actionButton) return;

      const internshipId = actionButton.dataset.id;
      const action = actionButton.dataset.action;

      if (action === "save") {
        toggleSaveInternship(internshipId);
      } else if (action === "apply") {
        openApplyModal(internshipId, actionButton);
      }
    });

    // Modal controls
    dom.closeModalBtn.addEventListener("click", closeApplyModal);
    dom.cancelApplyBtn.addEventListener("click", closeApplyModal);
    dom.applyModal.addEventListener("cancel", (event) => {
      event.preventDefault();
      closeApplyModal();
    });
    dom.applyModal.addEventListener("click", (event) => {
      // Close when clicking the backdrop outside the modal container
      if (event.target === dom.applyModal) {
        closeApplyModal();
      }
    });
    dom.applyForm.addEventListener("submit", handleApplySubmit);

    // Contact form submission
    dom.contactForm.addEventListener("submit", handleContactSubmit);
  }

  function init() {
    state.savedIds = readIdSetFromStorage(STORAGE_KEYS.saved);
    state.appliedIds = readIdSetFromStorage(STORAGE_KEYS.applied);
    updateSavedBadge();
    bindEvents();
    loadInternships();
  }

  init();
})();
