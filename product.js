(function () {
    const localCatalog = Array.isArray(window.ALL_THINGS_SKI_PRODUCTS) ? window.ALL_THINGS_SKI_PRODUCTS : [];
    const engine = window.ALL_THINGS_SKI_ENGINE;
    const SAVED_KEY = "allThingsSkiSavedSlugs";
    const COMPARE_KEY = "allThingsSkiCompareSlugs";
    const MAX_COMPARE = 3;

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

    function buildProductImageMarkup(imageSrc, fallbackSrc, imageAlt, className, loadingMode) {
        const primaryImage = imageSrc || fallbackSrc || "images/products/ski-placeholder.svg";
        const resolvedFallback = fallbackSrc || primaryImage;

        return '<img class="' + escapeHtml(className) + '" src="' + escapeHtml(primaryImage) + '" data-fallback-src="' + escapeHtml(resolvedFallback) + '" alt="' + escapeHtml(imageAlt) + '" loading="' + escapeHtml(loadingMode || "lazy") + '" referrerpolicy="no-referrer-when-downgrade">';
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
        const feedback = document.getElementById("detail-feedback");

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

    function findProductLocally(slug) {
        return engine.findProductBySlug(localCatalog, slug);
    }

    async function fetchProduct(slug) {
        if (window.location.protocol === "file:") {
            return findProductLocally(slug);
        }

        try {
            const response = await fetch("/api/products/" + encodeURIComponent(slug), {
                headers: {
                    Accept: "application/json"
                }
            });

            if (!response.ok) {
                throw new Error("Detail request failed");
            }

            return await response.json();
        } catch (error) {
            return findProductLocally(slug);
        }
    }

    function renderState(title, message) {
        const state = document.getElementById("product-state");
        state.classList.remove("hidden");
        state.innerHTML = "" +
            "<h2>" + escapeHtml(title) + "</h2>" +
            "<p>" + escapeHtml(message) + "</p>";
    }

    function readRecommendationContext(slug) {
        try {
            const raw = window.sessionStorage.getItem("allThingsSkiRecommendationContext");
            const parsed = raw ? JSON.parse(raw) : {};
            return parsed[slug] || null;
        } catch (error) {
            return null;
        }
    }

    function renderRecommendationContext(product) {
        const shell = document.getElementById("recommendation-context");
        const params = new URLSearchParams(window.location.search);
        const source = params.get("source");
        const context = readRecommendationContext(product.slug);
        const queryReasons = [params.get("reason1"), params.get("reason2")].filter(Boolean);
        const reasons = context && context.matchReasons && context.matchReasons.length
            ? context.matchReasons
            : queryReasons;

        if (source !== "recommendation" || !reasons.length) {
            shell.classList.add("hidden");
            shell.innerHTML = "";
            return;
        }

        shell.innerHTML = '' +
            '<span class="eyebrow eyebrow-light">Why this ski ranked well</span>' +
            '<h2>Recommendation context</h2>' +
            '<ul class="match-reason-list">' +
                reasons.map(function (reason) {
                    return '<li class="match-reason-item">' + escapeHtml(reason) + '</li>';
                }).join("") +
            '</ul>';

        shell.classList.remove("hidden");
    }

    function getBackPage() {
        const params = new URLSearchParams(window.location.search);
        const requestedPage = params.get("back") || "products.html";
        const allowedPages = {
            "products.html": "Back to catalog",
            "k2.html": "Back to K2 catalog",
            "rossignol.html": "Back to Rossignol catalog",
            "volkl.html": "Back to Volkl catalog"
        };

        return {
            href: Object.prototype.hasOwnProperty.call(allowedPages, requestedPage) ? requestedPage : "products.html",
            label: allowedPages[requestedPage] || "Back to catalog"
        };
    }

    function buildProductHref(product) {
        const backPage = getBackPage();
        const params = new URLSearchParams();
        params.set("slug", product.slug);
        params.set("back", backPage.href);
        return "product.html?" + params.toString();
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

    function renderRelatedProducts(product) {
        const relatedShell = document.getElementById("related-shell");
        const relatedGrid = document.getElementById("related-products");
        const savedSlugs = getSavedSlugs();
        const compareSlugs = getCompareSlugs();

        const relatedProducts = localCatalog.filter(function (candidate) {
            if (candidate.slug === product.slug) {
                return false;
            }

            return candidate.brand === product.brand || candidate.skiType === product.skiType;
        }).slice(0, 3);

        if (!relatedProducts.length) {
            relatedShell.classList.add("hidden");
            return;
        }

        relatedGrid.innerHTML = relatedProducts.map(function (item) {
            const detailHref = buildProductHref(item);
            const isSaved = savedSlugs.indexOf(item.slug) !== -1;
            const inCompare = compareSlugs.indexOf(item.slug) !== -1;

            return '' +
                '<article class="product-card">' +
                    '<a class="product-card-media-link" href="' + detailHref + '">' +
                        buildProductImageMarkup(item.image, item.fallbackImage, item.imageAlt, "product-card-image", "lazy") +
                    '</a>' +
                    '<div class="product-card-body">' +
                        '<p class="product-card-brand">' + escapeHtml(item.brand) + '</p>' +
                        '<a class="product-card-title-link" href="' + detailHref + '">' +
                            '<h3 class="product-card-title">' + escapeHtml(item.name) + '</h3>' +
                        '</a>' +
                        '<p class="product-card-summary">' + escapeHtml(item.summary) + '</p>' +
                        '<div class="product-card-tags">' +
                            '<span class="product-tag">' + escapeHtml(formatLabel(item.skillLevel)) + '</span>' +
                            '<span class="product-tag">' + escapeHtml(formatLabel(item.skiType)) + '</span>' +
                        '</div>' +
                        '<div class="product-card-utility-row">' +
                            '<button type="button" class="utility-toggle' + (isSaved ? ' is-active' : '') + '" data-toggle-save="' + escapeHtml(item.slug) + '">' + (isSaved ? 'Saved' : 'Save ski') + '</button>' +
                            '<button type="button" class="utility-toggle' + (inCompare ? ' is-active' : '') + '" data-toggle-compare="' + escapeHtml(item.slug) + '">' + (inCompare ? 'In compare' : 'Compare ski') + '</button>' +
                        '</div>' +
                        '<div class="product-card-footer">' +
                            '<span class="product-card-price">' + escapeHtml(item.priceText) + '</span>' +
                            '<a class="product-card-link" href="' + detailHref + '">Open detail page</a>' +
                        '</div>' +
                    '</div>' +
                '</article>';
        }).join("");

        relatedShell.classList.remove("hidden");
        bindImageFallbacks(relatedGrid);
    }

    function renderProduct(product) {
        const card = document.getElementById("product-card");
        const state = document.getElementById("product-state");
        const pageBack = getBackPage();
        const backLink = document.getElementById("product-back-link");
        const savedSlugs = getSavedSlugs();
        const compareSlugs = getCompareSlugs();
        const isSaved = savedSlugs.indexOf(product.slug) !== -1;
        const inCompare = compareSlugs.indexOf(product.slug) !== -1;
        const lengthsMarkup = (product.lengths || []).map(function (length) {
            return '<span class="product-tag">' + escapeHtml(length) + '</span>';
        }).join("");
        const galleryItems = [product.image].concat(product.gallery || []).filter(function (image, index, images) {
            return image && images.indexOf(image) === index;
        });
        const galleryMarkup = galleryItems.map(function (image, index) {
            return buildProductImageMarkup(
                image,
                product.fallbackImage,
                product.imageAlt,
                'product-gallery-image' + (index === 0 ? ' product-gallery-image-primary' : ''),
                index === 0 ? "eager" : "lazy"
            );
        }).join("");

        const specLabels = {
            waistWidth: "Waist width",
            turnRadius: "Turn radius feel",
            core: "Core",
            profile: "Profile",
            construction: "Construction",
            idealFor: "Ideal for"
        };

        const specMarkup = Object.keys(product.specs || {}).map(function (key) {
            return '' +
                '<div class="spec-item">' +
                    '<dt>' + escapeHtml(specLabels[key] || key) + '</dt>' +
                    '<dd>' + escapeHtml(product.specs[key]) + '</dd>' +
                '</div>';
        }).join("");

        document.title = "AllThingsSki | " + product.name;

        if (backLink) {
            backLink.href = pageBack.href;
            backLink.textContent = pageBack.label;
        }

        card.innerHTML = '' +
            '<div class="product-layout">' +
                '<div class="product-visual">' +
                    '<div class="product-gallery">' + galleryMarkup + '</div>' +
                    '<p class="image-source-note">Images prefer manufacturer photography and automatically switch to bundled artwork if a remote asset is unavailable.</p>' +
                '</div>' +
                '<div class="product-copy">' +
                    '<p class="product-brand-line">' + escapeHtml(product.brand) + '</p>' +
                    '<h1>' + escapeHtml(product.name) + '</h1>' +
                    '<p class="product-summary">' + escapeHtml(product.summary) + '</p>' +
                    '<div class="product-meta-tags">' +
                        '<span class="product-tag">' + escapeHtml(formatLabel(product.skillLevel)) + '</span>' +
                        '<span class="product-tag">' + escapeHtml(formatLabel(product.skiType)) + '</span>' +
                        '<span class="product-tag">' + escapeHtml(product.terrain) + '</span>' +
                    '</div>' +
                    '<div class="product-card-utility-row detail-toggle-row">' +
                        '<button type="button" class="utility-toggle' + (isSaved ? ' is-active' : '') + '" data-toggle-save="' + escapeHtml(product.slug) + '">' + (isSaved ? 'Saved to shortlist' : 'Save ski') + '</button>' +
                        '<button type="button" class="utility-toggle' + (inCompare ? ' is-active' : '') + '" data-toggle-compare="' + escapeHtml(product.slug) + '">' + (inCompare ? 'In compare' : 'Compare ski') + '</button>' +
                    '</div>' +
                    '<p class="product-price-line">' + escapeHtml(product.priceText) + '</p>' +
                    '<p class="product-description">' + escapeHtml(product.description) + '</p>' +
                    '<div class="detail-actions">' +
                        '<a class="detail-primary-link" href="' + escapeHtml(product.originalUrl) + '" target="_blank" rel="noopener noreferrer">Visit original site</a>' +
                        '<a class="secondary-link" href="' + escapeHtml(pageBack.href) + '">' + escapeHtml(pageBack.label) + '</a>' +
                    '</div>' +
                '</div>' +
            '</div>' +
            '<div class="detail-columns">' +
                '<section class="detail-panel">' +
                    '<h2>Available lengths</h2>' +
                    '<div class="length-pill-list">' + lengthsMarkup + '</div>' +
                '</section>' +
                '<section class="detail-panel">' +
                    '<h2>Product specs</h2>' +
                    '<dl class="spec-list">' + specMarkup + '</dl>' +
                '</section>' +
            '</div>';

        state.classList.add("hidden");
        card.classList.remove("hidden");
        bindImageFallbacks(card);
        renderRecommendationContext(product);
        renderRelatedProducts(product);
    }

    document.addEventListener("DOMContentLoaded", async function () {
        const slug = new URLSearchParams(window.location.search).get("slug");
        let currentProduct = null;

        if (!slug) {
            renderState("No ski selected", "Open a ski from the catalog page to see the full detail view.");
            return;
        }

        currentProduct = await fetchProduct(slug);

        if (!currentProduct) {
            renderState("Ski not found", "That product slug was not found in the curated catalog. Try another ski from the main catalog page.");
            return;
        }

        renderProduct(currentProduct);

        document.addEventListener("click", function (event) {
            const saveButton = event.target.closest("[data-toggle-save]");
            const compareButton = event.target.closest("[data-toggle-compare]");

            if (saveButton) {
                toggleSaved(saveButton.getAttribute("data-toggle-save"));
                renderProduct(currentProduct);
                return;
            }

            if (compareButton) {
                toggleCompare(compareButton.getAttribute("data-toggle-compare"));
                renderProduct(currentProduct);
            }
        });

        window.addEventListener("storage", function () {
            renderProduct(currentProduct);
        });
    });
}());
