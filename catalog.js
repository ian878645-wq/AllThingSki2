(function () {
    const localCatalog = Array.isArray(window.ALL_THINGS_SKI_PRODUCTS) ? window.ALL_THINGS_SKI_PRODUCTS : [];
    const engine = window.ALL_THINGS_SKI_ENGINE;
    const SAVED_KEY = "allThingsSkiSavedSlugs";
    const COMPARE_KEY = "allThingsSkiCompareSlugs";
    const MAX_COMPARE = 3;
    const pageConfig = readPageConfig();
    const searchState = {
        q: "",
        skillLevel: "",
        skiType: "",
        brand: pageConfig.lockedBrand,
        ability: "",
        terrain: "",
        conditions: "",
        style: "",
        feel: ""
    };
    const uiState = {
        openPanel: "",
        quizOpen: false
    };

    function readPageConfig() {
        const body = document.body || {};

        return {
            currentPage: currentPageName(),
            lockedBrand: String(body.dataset.pageBrand || "").trim(),
            allowBrandSelection: body.dataset.brandEditable !== "false"
        };
    }

    function currentPageName() {
        const pathname = window.location.pathname || "";
        const parts = pathname.split("/").filter(Boolean);

        return parts.length ? parts[parts.length - 1] : "products.html";
    }

    function getBackLabel(pageName) {
        const labels = {
            "products.html": "Back to catalog",
            "k2.html": "Back to K2 catalog",
            "rossignol.html": "Back to Rossignol catalog",
            "volkl.html": "Back to Volkl catalog"
        };

        return labels[pageName] || "Back to catalog";
    }

    function escapeHtml(value) {
        return String(value)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    function formatLabel(value) {
        return engine ? engine.formatLabel(value) : String(value || "");
    }

    function buildProductImageMarkup(product, className) {
        const primaryImage = product.image || product.fallbackImage || "images/products/ski-placeholder.svg";
        const fallbackImage = product.fallbackImage || primaryImage;

        return '<img class="' + escapeHtml(className) + '" src="' + escapeHtml(primaryImage) + '" data-fallback-src="' + escapeHtml(fallbackImage) + '" alt="' + escapeHtml(product.imageAlt) + '" loading="lazy" referrerpolicy="no-referrer-when-downgrade">';
    }

    function bindImageFallbacks(scope) {
        if (!scope) {
            return;
        }

        scope.querySelectorAll("img[data-fallback-src]").forEach(function (image) {
            if (image.dataset.fallbackBound === "true") {
                return;
            }

            image.dataset.fallbackBound = "true";
            image.addEventListener("error", function () {
                const fallbackSrc = image.getAttribute("data-fallback-src");

                if (!fallbackSrc || image.dataset.fallbackApplied === "true" || image.getAttribute("src") === fallbackSrc) {
                    return;
                }

                image.dataset.fallbackApplied = "true";
                image.classList.add("is-fallback-image");
                image.setAttribute("src", fallbackSrc);
            });
        });
    }

    function getBrandOptions(products) {
        return engine ? engine.getBrandOptions(products) : [];
    }

    function getProductBySlug(slug) {
        return localCatalog.find(function (product) {
            return product.slug === slug;
        }) || null;
    }

    function readStoredSlugs(key) {
        try {
            const raw = window.localStorage.getItem(key);
            const parsed = raw ? JSON.parse(raw) : [];
            return Array.isArray(parsed) ? parsed.filter(Boolean) : [];
        } catch (error) {
            return [];
        }
    }

    function writeStoredSlugs(key, values) {
        try {
            window.localStorage.setItem(key, JSON.stringify(values));
        } catch (error) {
            return;
        }
    }

    function getSavedSlugs() {
        return readStoredSlugs(SAVED_KEY);
    }

    function getCompareSlugs() {
        return readStoredSlugs(COMPARE_KEY);
    }

    function setSavedSlugs(values) {
        writeStoredSlugs(SAVED_KEY, values);
    }

    function setCompareSlugs(values) {
        writeStoredSlugs(COMPARE_KEY, values);
    }

    function showFeedback(message) {
        const feedback = document.getElementById("action-feedback");

        if (!feedback) {
            return;
        }

        if (!message) {
            feedback.classList.add("hidden");
            feedback.textContent = "";
            return;
        }

        feedback.textContent = message;
        feedback.classList.remove("hidden");
        window.clearTimeout(showFeedback.timeoutId);
        showFeedback.timeoutId = window.setTimeout(function () {
            feedback.classList.add("hidden");
        }, 2600);
    }

    function getLocalPayload(filters) {
        const products = engine.searchProducts(localCatalog, filters).map(engine.buildSummary);

        return {
            total: products.length,
            recommendationActive: engine.hasRecommendationInputs(filters),
            activePreferences: engine.describeActivePreferences(filters),
            products: products
        };
    }

    async function fetchSearchResults(filters) {
        if (window.location.protocol === "file:") {
            return getLocalPayload(filters);
        }

        const url = new URL("/api/products", window.location.origin);

        Object.keys(filters).forEach(function (key) {
            if (filters[key]) {
                url.searchParams.set(key, filters[key]);
            }
        });

        try {
            const response = await fetch(url.toString(), {
                headers: {
                    Accept: "application/json"
                }
            });

            if (!response.ok) {
                throw new Error("Search request failed");
            }

            return await response.json();
        } catch (error) {
            return getLocalPayload(filters);
        }
    }

    function buildProductHref(product) {
        const params = new URLSearchParams();
        params.set("slug", product.slug);
        params.set("back", pageConfig.currentPage);

        if (product.matchReasons && product.matchReasons.length) {
            params.set("source", "recommendation");
            product.matchReasons.slice(0, 2).forEach(function (reason, index) {
                params.set("reason" + (index + 1), reason);
            });
        }

        return "product.html?" + params.toString();
    }

    function rememberRecommendationContext(products) {
        try {
            const storedContext = {};

            products.forEach(function (product) {
                storedContext[product.slug] = {
                    matchScore: product.matchScore || 0,
                    matchReasons: product.matchReasons || []
                };
            });

            window.sessionStorage.setItem("allThingsSkiRecommendationContext", JSON.stringify(storedContext));
        } catch (error) {
            return;
        }
    }

    function updateActionCounts() {
        document.getElementById("saved-count").textContent = getSavedSlugs().length;
        document.getElementById("compare-count").textContent = getCompareSlugs().length;
    }

    function syncQueryString() {
        if (!window.history || !window.history.replaceState) {
            return;
        }

        const params = new URLSearchParams();

        Object.keys(searchState).forEach(function (key) {
            if (searchState[key] && (!pageConfig.lockedBrand || key !== "brand")) {
                params.set(key, searchState[key]);
            }
        });

        const nextUrl = params.toString() ? pageConfig.currentPage + "?" + params.toString() : pageConfig.currentPage;
        window.history.replaceState({}, "", nextUrl);
    }

    function hydrateFromQueryString() {
        const params = new URLSearchParams(window.location.search);

        Object.keys(searchState).forEach(function (key) {
            const queryValue = params.get(key) || "";
            searchState[key] = key === "brand" && pageConfig.lockedBrand ? pageConfig.lockedBrand : queryValue;
        });
    }

    function populateBrandDropdown() {
        const brandDropdown = document.getElementById("dropdown3");

        if (!brandDropdown) {
            return;
        }

        if (pageConfig.lockedBrand && !pageConfig.allowBrandSelection) {
            brandDropdown.innerHTML = '<option value="' + escapeHtml(pageConfig.lockedBrand) + '">' + escapeHtml(pageConfig.lockedBrand) + "</option>";
            brandDropdown.disabled = true;
            brandDropdown.setAttribute("aria-disabled", "true");
            return;
        }

        const brands = getBrandOptions(localCatalog);

        brandDropdown.disabled = false;
        brandDropdown.removeAttribute("aria-disabled");
        brandDropdown.innerHTML = '<option value="">All brands</option>' + brands.map(function (brand) {
            return '<option value="' + escapeHtml(brand) + '">' + escapeHtml(brand) + "</option>";
        }).join("");
    }

    function assignFormValues(elements) {
        elements.searchInput.value = searchState.q;
        elements.skillDropdown.value = searchState.skillLevel;
        elements.typeDropdown.value = searchState.skiType;
        elements.brandDropdown.value = searchState.brand;
        elements.quizAbility.value = searchState.ability;
        elements.quizTerrain.value = searchState.terrain;
        elements.quizConditions.value = searchState.conditions;
        elements.quizStyle.value = searchState.style;
        elements.quizFeel.value = searchState.feel;
    }

    function resetQuiz(elements) {
        searchState.ability = "";
        searchState.terrain = "";
        searchState.conditions = "";
        searchState.style = "";
        searchState.feel = "";
        assignFormValues(elements);
    }

    function resetAll(elements) {
        Object.keys(searchState).forEach(function (key) {
            searchState[key] = key === "brand" && pageConfig.lockedBrand ? pageConfig.lockedBrand : "";
        });

        assignFormValues(elements);
    }

    function renderRecommendationBanner(payload) {
        const banner = document.getElementById("recommendation-banner");
        const summary = document.getElementById("recommendation-summary");
        const summaryParts = [];

        if (searchState.q) {
            summaryParts.push('Search intent: "' + searchState.q + '"');
        }

        (payload.activePreferences || []).forEach(function (entry) {
            summaryParts.push(entry);
        });

        if (!payload.recommendationActive) {
            banner.classList.add("hidden");
            summary.textContent = "";
            return;
        }

        summary.textContent = summaryParts.length
            ? summaryParts.join(" | ")
            : "Recommendation mode is re-ranking the catalog based on your current search.";

        banner.classList.remove("hidden");
    }

    function renderComparePanel() {
        const container = document.getElementById("compare-panel-content");
        const compareProducts = getCompareSlugs().map(getProductBySlug).filter(Boolean);

        if (!compareProducts.length) {
            container.innerHTML = '' +
                '<div class="panel-empty-state">' +
                    "<h3>No skis in compare yet.</h3>" +
                    "<p>Use the compare toggle on a ski card or detail page to add up to three models here.</p>" +
                "</div>";
            return;
        }

        container.innerHTML = '' +
            '<div class="compare-grid">' +
                compareProducts.map(function (product) {
                    return '' +
                        '<article class="compare-card">' +
                            buildProductImageMarkup(product, "compare-image") +
                            '<p class="product-card-brand">' + escapeHtml(product.brand) + "</p>" +
                            '<h3 class="compare-title">' + escapeHtml(product.name) + "</h3>" +
                            '<p class="compare-summary">' + escapeHtml(product.summary) + "</p>" +
                            '<div class="product-card-tags">' +
                                '<span class="product-tag">' + escapeHtml(formatLabel(product.skillLevel)) + "</span>" +
                                '<span class="product-tag">' + escapeHtml(formatLabel(product.skiType)) + "</span>" +
                            "</div>" +
                            '<dl class="compare-specs">' +
                                '<div class="compare-spec-row"><dt>Terrain</dt><dd>' + escapeHtml(product.terrain) + "</dd></div>" +
                                '<div class="compare-spec-row"><dt>Waist</dt><dd>' + escapeHtml((product.specs && product.specs.waistWidth) || "See detail page") + "</dd></div>" +
                                '<div class="compare-spec-row"><dt>Profile</dt><dd>' + escapeHtml((product.specs && product.specs.profile) || "See detail page") + "</dd></div>" +
                                '<div class="compare-spec-row"><dt>Core</dt><dd>' + escapeHtml((product.specs && product.specs.core) || "See detail page") + "</dd></div>" +
                            "</dl>" +
                            '<div class="panel-card-actions">' +
                                '<a class="product-card-link" href="' + buildProductHref(product) + '">Open details</a>' +
                                '<button type="button" class="secondary-link panel-action-button" data-remove-compare="' + escapeHtml(product.slug) + '">Remove</button>' +
                            "</div>" +
                        "</article>";
                }).join("") +
            "</div>";

        bindImageFallbacks(container);
    }

    function renderSavedPanel() {
        const container = document.getElementById("saved-panel-content");
        const compareSlugs = getCompareSlugs();
        const savedProducts = getSavedSlugs().map(getProductBySlug).filter(Boolean);

        if (!savedProducts.length) {
            container.innerHTML = '' +
                '<div class="panel-empty-state">' +
                    "<h3>No saved skis yet.</h3>" +
                    "<p>Use the save toggle on a ski card or detail page to build a shortlist here.</p>" +
                "</div>";
            return;
        }

        container.innerHTML = '' +
            '<div class="saved-list">' +
                savedProducts.map(function (product) {
                    const inCompare = compareSlugs.indexOf(product.slug) !== -1;

                    return '' +
                        '<article class="saved-card">' +
                            buildProductImageMarkup(product, "saved-image") +
                            '<div class="saved-copy">' +
                                '<p class="product-card-brand">' + escapeHtml(product.brand) + "</p>" +
                                '<h3 class="saved-title">' + escapeHtml(product.name) + "</h3>" +
                                '<p class="saved-summary">' + escapeHtml(product.summary) + "</p>" +
                                '<div class="panel-card-actions">' +
                                    '<a class="product-card-link" href="' + buildProductHref(product) + '">Open details</a>' +
                                    '<button type="button" class="secondary-link panel-action-button' + (inCompare ? " is-active" : "") + '" data-toggle-compare="' + escapeHtml(product.slug) + '">' + (inCompare ? "In compare" : "Add to compare") + "</button>" +
                                    '<button type="button" class="secondary-link panel-action-button" data-toggle-save="' + escapeHtml(product.slug) + '">Remove saved</button>' +
                                "</div>" +
                            "</div>" +
                        "</article>";
                }).join("") +
            "</div>";

        bindImageFallbacks(container);
    }

    function renderResults(payload) {
        const products = Array.isArray(payload.products) ? payload.products : [];
        const resultsGrid = document.getElementById("results-grid");
        const emptyState = document.getElementById("results-empty");
        const count = document.getElementById("results-count");
        const activeFilters = document.getElementById("active-filters");
        const activeParts = [];
        const savedSlugs = getSavedSlugs();
        const compareSlugs = getCompareSlugs();

        resultsGrid.innerHTML = "";
        renderRecommendationBanner(payload);
        rememberRecommendationContext(products);

        if (pageConfig.lockedBrand) {
            activeParts.push("Brand page: " + pageConfig.lockedBrand);
        } else if (searchState.brand) {
            activeParts.push("Brand filter: " + searchState.brand);
        }

        if (searchState.skillLevel) {
            activeParts.push("Skill filter: " + formatLabel(searchState.skillLevel));
        }
        if (searchState.skiType) {
            activeParts.push("Type filter: " + formatLabel(searchState.skiType));
        }

        count.textContent = products.length === 1 ? "1 ski found" : products.length + " skis found";
        activeFilters.textContent = activeParts.length ? activeParts.join(" | ") : "Showing the full curated ski catalog.";

        if (!products.length) {
            emptyState.classList.remove("hidden");
            return;
        }

        emptyState.classList.add("hidden");

        resultsGrid.innerHTML = products.map(function (product, index) {
            const detailHref = buildProductHref(product);
            const bestMatch = payload.recommendationActive && index === 0;
            const reasons = (product.matchReasons || []).map(function (reason) {
                return '<li class="match-reason-item">' + escapeHtml(reason) + "</li>";
            }).join("");
            const isSaved = savedSlugs.indexOf(product.slug) !== -1;
            const inCompare = compareSlugs.indexOf(product.slug) !== -1;

            return '' +
                '<article class="product-card' + (bestMatch ? " product-card-featured" : "") + '">' +
                    '<a class="product-card-media-link" href="' + detailHref + '">' +
                        buildProductImageMarkup(product, "product-card-image") +
                    "</a>" +
                    '<div class="product-card-body">' +
                        (bestMatch ? '<p class="best-match-badge">Top recommendation</p>' : "") +
                        '<p class="product-card-brand">' + escapeHtml(product.brand) + "</p>" +
                        '<a class="product-card-title-link" href="' + detailHref + '">' +
                            '<h3 class="product-card-title">' + escapeHtml(product.name) + "</h3>" +
                        "</a>" +
                        '<p class="product-card-summary">' + escapeHtml(product.summary) + "</p>" +
                        '<div class="product-card-tags">' +
                            '<span class="product-tag">' + escapeHtml(formatLabel(product.skillLevel)) + "</span>" +
                            '<span class="product-tag">' + escapeHtml(formatLabel(product.skiType)) + "</span>" +
                            '<span class="product-tag">' + escapeHtml(product.terrain) + "</span>" +
                        "</div>" +
                        (reasons ? '<ul class="match-reason-list">' + reasons + "</ul>" : "") +
                        '<div class="product-card-utility-row">' +
                            '<button type="button" class="utility-toggle' + (isSaved ? " is-active" : "") + '" data-toggle-save="' + escapeHtml(product.slug) + '">' + (isSaved ? "Saved" : "Save ski") + "</button>" +
                            '<button type="button" class="utility-toggle' + (inCompare ? " is-active" : "") + '" data-toggle-compare="' + escapeHtml(product.slug) + '">' + (inCompare ? "In compare" : "Compare ski") + "</button>" +
                        "</div>" +
                        '<div class="product-card-footer">' +
                            '<span class="product-card-price">' + escapeHtml(product.priceText) + "</span>" +
                            '<a class="product-card-link" href="' + detailHref + '">View ski details</a>' +
                        "</div>" +
                    "</div>" +
                "</article>";
        }).join("");

        bindImageFallbacks(resultsGrid);
    }

    function openOverlay(kind) {
        const overlay = document.getElementById("modal-overlay");
        const quizModal = document.getElementById("quiz-modal");
        const comparePanel = document.getElementById("compare-panel");
        const savedPanel = document.getElementById("saved-panel");

        uiState.quizOpen = kind === "quiz";
        uiState.openPanel = kind === "compare" || kind === "saved" ? kind : "";

        overlay.classList.toggle("hidden", !kind);
        quizModal.classList.toggle("hidden", kind !== "quiz");
        comparePanel.classList.toggle("hidden", kind !== "compare");
        savedPanel.classList.toggle("hidden", kind !== "saved");

        quizModal.setAttribute("aria-hidden", kind === "quiz" ? "false" : "true");
        comparePanel.setAttribute("aria-hidden", kind === "compare" ? "false" : "true");
        savedPanel.setAttribute("aria-hidden", kind === "saved" ? "false" : "true");
        document.body.classList.toggle("overlay-open", Boolean(kind));
    }

    function closeOverlay() {
        openOverlay("");
    }

    function toggleSaved(slug) {
        const savedSlugs = getSavedSlugs();
        const index = savedSlugs.indexOf(slug);

        if (index === -1) {
            savedSlugs.push(slug);
            setSavedSlugs(savedSlugs);
            showFeedback("Ski saved to your shortlist.");
        } else {
            savedSlugs.splice(index, 1);
            setSavedSlugs(savedSlugs);
            showFeedback("Ski removed from your shortlist.");
        }
    }

    function toggleCompare(slug) {
        const compareSlugs = getCompareSlugs();
        const index = compareSlugs.indexOf(slug);

        if (index !== -1) {
            compareSlugs.splice(index, 1);
            setCompareSlugs(compareSlugs);
            showFeedback("Ski removed from compare.");
            return true;
        }

        if (compareSlugs.length >= MAX_COMPARE) {
            showFeedback("You can compare up to three skis at a time.");
            return false;
        }

        compareSlugs.push(slug);
        setCompareSlugs(compareSlugs);
        showFeedback("Ski added to compare.");
        return true;
    }

    function rerenderChrome(lastPayload) {
        updateActionCounts();
        renderComparePanel();
        renderSavedPanel();

        if (lastPayload) {
            renderResults(lastPayload);
        }
    }

    document.addEventListener("DOMContentLoaded", function () {
        const elements = {
            searchInput: document.getElementById("search-bar"),
            skillDropdown: document.getElementById("dropdown1"),
            typeDropdown: document.getElementById("dropdown2"),
            brandDropdown: document.getElementById("dropdown3"),
            quizForm: document.getElementById("ski-quiz"),
            quizAbility: document.getElementById("quiz-ability"),
            quizTerrain: document.getElementById("quiz-terrain"),
            quizConditions: document.getElementById("quiz-conditions"),
            quizStyle: document.getElementById("quiz-style"),
            quizFeel: document.getElementById("quiz-feel"),
            quizStatus: document.getElementById("quiz-status"),
            resetQuizButton: document.getElementById("reset-quiz"),
            resetAllButton: document.getElementById("reset-all"),
            openQuizButton: document.getElementById("open-quiz"),
            openCompareButton: document.getElementById("open-compare"),
            openSavedButton: document.getElementById("open-saved"),
            closeQuizButton: document.getElementById("close-quiz"),
            overlay: document.getElementById("modal-overlay"),
            adjustQuizButton: document.getElementById("adjust-quiz")
        };
        let debounceTimer;
        let lastPayload = null;

        populateBrandDropdown();
        hydrateFromQueryString();
        assignFormValues(elements);
        updateActionCounts();
        renderComparePanel();
        renderSavedPanel();

        async function refreshResults(statusMessage) {
            document.getElementById("results-count").textContent = "Loading skis...";

            if (statusMessage) {
                elements.quizStatus.textContent = statusMessage;
            }

            const payload = await fetchSearchResults(searchState);
            lastPayload = payload;
            syncQueryString();
            renderResults(payload);
            updateActionCounts();
        }

        elements.searchInput.addEventListener("input", function () {
            searchState.q = elements.searchInput.value.trim();
            window.clearTimeout(debounceTimer);
            debounceTimer = window.setTimeout(function () {
                refreshResults("Search is refining the ski ranking in real time.");
            }, 180);
        });

        elements.skillDropdown.addEventListener("change", function () {
            searchState.skillLevel = this.value;
            refreshResults("Applying your skill-level filter.");
        });

        elements.typeDropdown.addEventListener("change", function () {
            searchState.skiType = this.value;
            refreshResults("Applying your ski-type filter.");
        });

        elements.brandDropdown.addEventListener("change", function () {
            if (!pageConfig.lockedBrand) {
                searchState.brand = this.value;
                refreshResults("Applying your brand filter.");
            }
        });

        elements.quizForm.addEventListener("submit", function (event) {
            event.preventDefault();
            searchState.ability = elements.quizAbility.value;
            searchState.terrain = elements.quizTerrain.value;
            searchState.conditions = elements.quizConditions.value;
            searchState.style = elements.quizStyle.value;
            searchState.feel = elements.quizFeel.value;
            closeOverlay();
            refreshResults("Quiz preferences are now shaping the recommendation order.");
        });

        elements.resetQuizButton.addEventListener("click", function () {
            resetQuiz(elements);
            refreshResults("Quiz preferences cleared. You are back to search-and-filter browsing.");
        });

        elements.resetAllButton.addEventListener("click", function () {
            resetAll(elements);
            refreshResults("All search and recommendation settings cleared.");
        });

        elements.openQuizButton.addEventListener("click", function () {
            openOverlay("quiz");
        });

        elements.adjustQuizButton.addEventListener("click", function () {
            openOverlay("quiz");
        });

        elements.openCompareButton.addEventListener("click", function () {
            renderComparePanel();
            openOverlay("compare");
        });

        elements.openSavedButton.addEventListener("click", function () {
            renderSavedPanel();
            openOverlay("saved");
        });

        elements.closeQuizButton.addEventListener("click", closeOverlay);
        elements.overlay.addEventListener("click", closeOverlay);

        document.addEventListener("click", function (event) {
            const saveButton = event.target.closest("[data-toggle-save]");
            const compareButton = event.target.closest("[data-toggle-compare]");
            const removeCompareButton = event.target.closest("[data-remove-compare]");
            const closePanelButton = event.target.closest("[data-close-panel]");

            if (closePanelButton) {
                closeOverlay();
                return;
            }

            if (saveButton) {
                toggleSaved(saveButton.getAttribute("data-toggle-save"));
                rerenderChrome(lastPayload);
                return;
            }

            if (compareButton) {
                toggleCompare(compareButton.getAttribute("data-toggle-compare"));
                rerenderChrome(lastPayload);
                return;
            }

            if (removeCompareButton) {
                toggleCompare(removeCompareButton.getAttribute("data-remove-compare"));
                rerenderChrome(lastPayload);
            }
        });

        window.addEventListener("storage", function () {
            rerenderChrome(lastPayload);
        });

        document.addEventListener("keydown", function (event) {
            if (event.key === "Escape") {
                closeOverlay();
            }
        });

        document.querySelectorAll("[data-brand-page-link]").forEach(function (link) {
            link.textContent = getBackLabel(pageConfig.currentPage);
        });

        refreshResults();
    });
}());
