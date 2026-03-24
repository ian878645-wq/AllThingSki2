(function (root, factory) {
    const engine = factory();

    if (typeof module === "object" && module.exports) {
        module.exports = engine;
    }

    if (root) {
        root.ALL_THINGS_SKI_ENGINE = engine;
    }
}(typeof globalThis !== "undefined" ? globalThis : this, function () {
    const FIELD_LABELS = {
        skillLevel: "skill level",
        skiType: "ski type",
        terrain: "terrain",
        conditions: "snow conditions",
        style: "style",
        feel: "feel"
    };

    const SYNONYM_GROUPS = [
        ["all mountain", "all-mountain"],
        ["frontside", "piste", "carving"],
        ["pow", "powder", "deep"],
        ["playful", "surfy", "slashy"],
        ["stable", "damp", "charger"],
        ["easy", "forgiving", "beginner"]
    ];

    const INTENT_RULES = [
        {
            terms: ["beginner", "new", "easy", "forgiving", "learning"],
            label: "beginner-friendly",
            matchFields: {
                skillLevel: ["beginner"],
                skiType: ["frontside", "all-mountain"],
                feelTags: ["forgiving", "easy", "nimble", "smooth"]
            },
            reason: "Friendly for newer skiers and progression days."
        },
        {
            terms: ["intermediate", "progression", "versatile", "allrounder"],
            label: "versatile progression",
            matchFields: {
                skillLevel: ["intermediate"],
                skiType: ["all-mountain", "frontside"],
                feelTags: ["smooth", "balanced", "forgiving"],
                terrainTags: ["resort", "all-mountain", "groomers"]
            },
            reason: "Well suited to skiers building range across the mountain."
        },
        {
            terms: ["advanced", "expert", "aggressive", "charger"],
            label: "aggressive ride",
            matchFields: {
                skillLevel: ["advanced"],
                styleTags: ["charger", "fast"],
                feelTags: ["stable", "powerful", "damp"]
            },
            reason: "Built for stronger skiers who push speed and edge pressure."
        },
        {
            terms: ["powder", "float", "deep", "storm"],
            label: "powder focus",
            matchFields: {
                skiType: ["powder", "freeride"],
                terrainTags: ["powder", "big-mountain", "off-piste"],
                conditionTags: ["powder", "soft-snow"],
                feelTags: ["floaty", "loose"]
            },
            reason: "Prioritizes float and soft-snow confidence."
        },
        {
            terms: ["groomers", "groomer", "carving", "carver", "frontside", "piste"],
            label: "frontside carving",
            matchFields: {
                skiType: ["frontside", "all-mountain"],
                terrainTags: ["groomers", "frontside"],
                styleTags: ["carving"],
                conditionTags: ["hardpack"]
            },
            reason: "Strong fit for clean arcs on firm resort snow."
        },
        {
            terms: ["playful", "fun", "nimble", "quick", "slashy"],
            label: "playful feel",
            matchFields: {
                styleTags: ["playful", "quick", "freestyle", "surfy"],
                feelTags: ["nimble", "energetic", "loose"],
                terrainTags: ["park", "soft-snow", "bumps"]
            },
            reason: "Leans toward a looser, more creative ride."
        },
        {
            terms: ["stable", "damp", "planted", "powerful"],
            label: "stable feel",
            matchFields: {
                styleTags: ["charger", "fast"],
                feelTags: ["stable", "damp", "powerful", "precise"]
            },
            reason: "Designed for composure when the speed comes up."
        },
        {
            terms: ["park", "freestyle", "jib", "sidehits"],
            label: "freestyle bias",
            matchFields: {
                skiType: ["freestyle"],
                terrainTags: ["park", "freestyle", "bumps"],
                styleTags: ["freestyle", "playful"]
            },
            reason: "Better aligned with freestyle laps and side-hit skiing."
        },
        {
            terms: ["freeride", "offpiste", "off-piste", "bigmountain", "big-mountain"],
            label: "freeride terrain",
            matchFields: {
                skiType: ["freeride", "powder"],
                terrainTags: ["freeride", "off-piste", "big-mountain", "powder"]
            },
            reason: "Makes more sense away from pure frontside terrain."
        },
        {
            terms: ["mixed", "variable", "resort", "quiver", "versatile"],
            label: "mixed-condition versatility",
            matchFields: {
                skiType: ["all-mountain", "frontside", "freeride"],
                terrainTags: ["all-mountain", "resort"],
                conditionTags: ["mixed", "all-conditions"]
            },
            reason: "Handles changing resort conditions well."
        }
    ];

    function normalizeText(value) {
        return String(value || "")
            .trim()
            .toLowerCase()
            .replace(/[’']/g, "")
            .replace(/&/g, " and ")
            .replace(/\s+/g, " ");
    }

    function normalizePhrase(value) {
        return normalizeText(value)
            .replace(/[^a-z0-9\- ]+/g, " ")
            .replace(/\s+/g, " ")
            .trim();
    }

    function formatLabel(value) {
        return String(value || "")
            .split("-")
            .map(function (part) {
                return part ? part.charAt(0).toUpperCase() + part.slice(1) : "";
            })
            .join(" ");
    }

    function toArray(value) {
        return Array.isArray(value) ? value : [];
    }

    function unique(values) {
        return values.filter(function (value, index, array) {
            return value && array.indexOf(value) === index;
        });
    }

    function tokenize(value) {
        const normalized = normalizePhrase(value);
        const rawTokens = normalized.split(/\s+/).filter(function (token) {
            return token && token.length > 1;
        });
        const expanded = [];

        rawTokens.forEach(function (token) {
            expanded.push(token);

            if (token.indexOf("-") !== -1) {
                token.split("-").forEach(function (part) {
                    if (part && part.length > 1) {
                        expanded.push(part);
                    }
                });

                const joined = token.replace(/-/g, "");
                if (joined.length > 1) {
                    expanded.push(joined);
                }
            }
        });

        return unique(expanded);
    }

    function buildPhraseVariants(value) {
        const normalized = normalizePhrase(value);
        const variants = [];

        if (!normalized) {
            return variants;
        }

        variants.push(normalized);

        if (normalized.indexOf("-") !== -1) {
            variants.push(normalized.replace(/-/g, " "));
        }

        if (normalized.indexOf(" ") !== -1) {
            variants.push(normalized.replace(/\s+/g, "-"));
        }

        return unique(variants);
    }

    function buildBasicSearchSignals(query) {
        const text = normalizePhrase(query);
        const phrases = buildPhraseVariants(text);
        const tokens = tokenize(text);

        SYNONYM_GROUPS.forEach(function (group) {
            const matched = group.some(function (term) {
                const normalizedTerm = normalizePhrase(term);
                return (
                    text.indexOf(normalizedTerm) !== -1 ||
                    phrases.indexOf(normalizedTerm) !== -1 ||
                    tokens.indexOf(normalizedTerm) !== -1
                );
            });

            if (!matched) {
                return;
            }

            group.forEach(function (term) {
                buildPhraseVariants(term).forEach(function (variant) {
                    phrases.push(variant);
                });

                tokenize(term).forEach(function (token) {
                    tokens.push(token);
                });
            });
        });

        return {
            text: text,
            phrases: unique(phrases),
            tokens: unique(tokens)
        };
    }

    function collectSearchableText(product) {
        return normalizePhrase([
            product.name,
            product.brand,
            product.summary,
            product.description,
            product.terrain,
            toArray(product.terrainTags).join(" "),
            toArray(product.conditionTags).join(" "),
            toArray(product.styleTags).join(" "),
            toArray(product.feelTags).join(" ")
        ].join(" "));
    }

    function collectAttributePhrases(product) {
        return unique([
            product.skiType,
            product.terrain
        ].concat(
            toArray(product.terrainTags),
            toArray(product.conditionTags),
            toArray(product.styleTags),
            toArray(product.feelTags)
        ).map(function (value) {
            return normalizePhrase(value);
        }));
    }

    function productMatchesRule(product, rule) {
        const productFields = {
            skillLevel: [product.skillLevel],
            skiType: [product.skiType],
            terrainTags: toArray(product.terrainTags),
            conditionTags: toArray(product.conditionTags),
            styleTags: toArray(product.styleTags),
            feelTags: toArray(product.feelTags)
        };

        return Object.keys(rule.matchFields).some(function (fieldName) {
            const expected = rule.matchFields[fieldName];
            const actual = productFields[fieldName] || [];

            return actual.some(function (actualValue) {
                return expected.indexOf(normalizePhrase(actualValue)) !== -1;
            });
        });
    }

    function resolveQueryConcepts(query) {
        const signals = typeof query === "string" ? buildBasicSearchSignals(query) : query;

        return INTENT_RULES.filter(function (rule) {
            return rule.terms.some(function (term) {
                const normalizedTerm = normalizePhrase(term);
                return (
                    signals.text.indexOf(normalizedTerm) !== -1 ||
                    signals.phrases.indexOf(normalizedTerm) !== -1 ||
                    signals.tokens.indexOf(normalizedTerm) !== -1
                );
            });
        });
    }

    function buildSearchSignals(query) {
        const signals = buildBasicSearchSignals(query);

        return Object.assign({}, signals, {
            concepts: resolveQueryConcepts(signals)
        });
    }

    function getBrandOptions(products) {
        return unique(products.map(function (product) {
            return product.brand;
        }).filter(Boolean)).sort();
    }

    function hasRecommendationInputs(filters) {
        return Boolean(
            normalizeText(filters.q) ||
            normalizeText(filters.ability) ||
            normalizeText(filters.terrain) ||
            normalizeText(filters.conditions) ||
            normalizeText(filters.style) ||
            normalizeText(filters.feel)
        );
    }

    function scoreAbility(product, ability) {
        const normalizedAbility = normalizePhrase(ability);
        const productSkill = normalizePhrase(product.skillLevel);

        if (!normalizedAbility) {
            return null;
        }

        if (normalizedAbility === productSkill) {
            return {
                score: 30,
                reason: "Lines up with your " + normalizedAbility + " ability level."
            };
        }

        if (normalizedAbility === "beginner" && productSkill === "intermediate") {
            return {
                score: 10,
                reason: "Still approachable for a skier moving past beginner terrain."
            };
        }

        if (normalizedAbility === "intermediate" && productSkill === "advanced") {
            return {
                score: 10,
                reason: "Leaves room to grow if you want a more capable ski."
            };
        }

        return {
            score: -8,
            reason: ""
        };
    }

    function scorePreference(product, answer, fieldName, tags, weight, positiveReason) {
        const normalizedAnswer = normalizePhrase(answer);

        if (!normalizedAnswer) {
            return null;
        }

        const haystacks = [
            normalizePhrase(product[fieldName]),
            normalizePhrase(product.terrain),
            toArray(tags).map(normalizePhrase).join(" ")
        ].join(" ");

        if (haystacks.indexOf(normalizedAnswer) !== -1) {
            return {
                score: weight,
                reason: positiveReason
            };
        }

        return {
            score: 0,
            reason: ""
        };
    }

    function buildSummary(product) {
        return {
            id: product.id,
            slug: product.slug,
            name: product.name,
            brand: product.brand,
            image: product.image,
            fallbackImage: product.fallbackImage,
            imageAlt: product.imageAlt,
            imageSourceUrl: product.imageSourceUrl,
            summary: product.summary,
            skillLevel: product.skillLevel,
            skiType: product.skiType,
            terrain: product.terrain,
            priceText: product.priceText,
            originalUrl: product.originalUrl,
            matchScore: product.matchScore || 0,
            matchReasons: toArray(product.matchReasons),
            matchedConcepts: toArray(product.matchedConcepts)
        };
    }

    function compareProducts(left, right) {
        if ((right.matchScore || 0) !== (left.matchScore || 0)) {
            return (right.matchScore || 0) - (left.matchScore || 0);
        }

        if (normalizeText(left.brand) !== normalizeText(right.brand)) {
            return normalizeText(left.brand) < normalizeText(right.brand) ? -1 : 1;
        }

        return normalizeText(left.name) < normalizeText(right.name) ? -1 : 1;
    }

    function searchProducts(products, filters) {
        const query = normalizePhrase(filters.q);
        const skillLevel = normalizePhrase(filters.skillLevel);
        const skiType = normalizePhrase(filters.skiType);
        const brand = normalizePhrase(filters.brand);
        const querySignals = buildSearchSignals(query);

        return products.map(function (product) {
            const productName = normalizePhrase(product.name);
            const productBrand = normalizePhrase(product.brand);
            const searchableText = collectSearchableText(product);
            const attributePhrases = collectAttributePhrases(product);
            const reasons = [];
            const matchedConcepts = [];
            let score = 0;
            let queryMatched = !query;
            let strongMatchFound = false;

            if (skillLevel && normalizePhrase(product.skillLevel) !== skillLevel) {
                return null;
            }

            if (skiType && normalizePhrase(product.skiType) !== skiType) {
                return null;
            }

            if (brand && normalizePhrase(product.brand) !== brand) {
                return null;
            }

            if (query) {
                if (productName === querySignals.text) {
                    score += 120;
                    queryMatched = true;
                    strongMatchFound = true;
                    reasons.push("Exact title match for your search.");
                } else if (querySignals.phrases.some(function (phrase) {
                    return phrase.length > 2 && productName.indexOf(phrase) !== -1;
                })) {
                    score += 72;
                    queryMatched = true;
                    strongMatchFound = true;
                    reasons.push("Title strongly matches your search.");
                }

                if (productBrand === querySignals.text || querySignals.phrases.indexOf(productBrand) !== -1) {
                    score += 48;
                    queryMatched = true;
                    strongMatchFound = true;
                    reasons.push("Exact brand match for your search.");
                } else if (querySignals.tokens.indexOf(productBrand) !== -1) {
                    score += 24;
                    queryMatched = true;
                    reasons.push("Brand line matches your search.");
                }

                const exactAttributeMatches = querySignals.phrases.filter(function (phrase) {
                    return phrase.length > 2 && attributePhrases.some(function (value) {
                        return value === phrase;
                    });
                });

                if (exactAttributeMatches.length) {
                    score += Math.min(42, exactAttributeMatches.length * 18);
                    queryMatched = true;
                    reasons.push("Ski type and terrain line up closely with your search.");
                } else {
                    const partialAttributeMatches = querySignals.phrases.filter(function (phrase) {
                        return phrase.length > 2 && attributePhrases.some(function (value) {
                            return value.indexOf(phrase) !== -1;
                        });
                    });

                    if (partialAttributeMatches.length) {
                        score += Math.min(24, partialAttributeMatches.length * 8);
                        queryMatched = true;
                    }
                }

                let alignedTokenCount = 0;

                querySignals.tokens.forEach(function (token) {
                    if (productName.indexOf(token) !== -1) {
                        score += 10;
                        queryMatched = true;
                        alignedTokenCount += 1;
                        return;
                    }

                    if (productBrand.indexOf(token) !== -1) {
                        score += 8;
                        queryMatched = true;
                        alignedTokenCount += 1;
                        return;
                    }

                    if (attributePhrases.some(function (value) {
                        return value.indexOf(token) !== -1;
                    })) {
                        score += 5;
                        queryMatched = true;
                        alignedTokenCount += 1;
                        return;
                    }

                    if (searchableText.indexOf(token) !== -1) {
                        score += 2;
                        queryMatched = true;
                    }
                });

                if (alignedTokenCount >= 2) {
                    score += 8;
                }

                querySignals.concepts.forEach(function (rule) {
                    if (productMatchesRule(product, rule)) {
                        score += strongMatchFound ? 10 : 14;
                        queryMatched = true;
                        matchedConcepts.push(rule.label);
                        reasons.push(rule.reason);
                    }
                });

                if (!queryMatched) {
                    return null;
                }
            }

            [
                scoreAbility(product, filters.ability),
                scorePreference(product, filters.terrain, "terrain", product.terrainTags, 24, "Matches the terrain you said you ski most."),
                scorePreference(product, filters.conditions, "terrain", product.conditionTags, 18, "Fits the snow conditions you described."),
                scorePreference(product, filters.style, "terrain", product.styleTags, 14, "Lines up with your skiing style."),
                scorePreference(product, filters.feel, "terrain", product.feelTags, 14, "Matches the ski feel you asked for.")
            ].forEach(function (result) {
                if (!result) {
                    return;
                }

                score += result.score;
                if (result.reason) {
                    reasons.push(result.reason);
                }
            });

            if (!query && !hasRecommendationInputs(filters)) {
                score = 0;
            }

            return Object.assign({}, product, {
                matchScore: score,
                matchReasons: unique(reasons.concat(toArray(product.matchNotes))).slice(0, 3),
                matchedConcepts: unique(matchedConcepts)
            });
        }).filter(Boolean).sort(compareProducts);
    }

    function findProductBySlug(products, slug) {
        const normalizedSlug = normalizeText(slug);

        return products.find(function (product) {
            return normalizeText(product.slug) === normalizedSlug;
        }) || null;
    }

    function describeActivePreferences(filters) {
        return [
            { key: "ability", value: filters.ability },
            { key: "terrain", value: filters.terrain },
            { key: "conditions", value: filters.conditions },
            { key: "style", value: filters.style },
            { key: "feel", value: filters.feel }
        ].filter(function (entry) {
            return normalizeText(entry.value);
        }).map(function (entry) {
            return FIELD_LABELS[entry.key] + ": " + formatLabel(entry.value);
        });
    }

    return {
        buildSummary: buildSummary,
        describeActivePreferences: describeActivePreferences,
        findProductBySlug: findProductBySlug,
        formatLabel: formatLabel,
        getBrandOptions: getBrandOptions,
        hasRecommendationInputs: hasRecommendationInputs,
        normalizeText: normalizeText,
        resolveQueryConcepts: resolveQueryConcepts,
        searchProducts: searchProducts
    };
}));
