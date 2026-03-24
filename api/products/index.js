const {
    describeActivePreferences,
    filterProducts,
    hasRecommendationInputs,
    toSummary
} = require("../../lib/catalog");

module.exports = function handler(req, res) {
    if (req.method !== "GET") {
        res.status(405).json({ error: "Method not allowed" });
        return;
    }

    const query = req.query || {};
    const products = filterProducts({
        q: query.q || "",
        skillLevel: query.skillLevel || "",
        skiType: query.skiType || "",
        brand: query.brand || "",
        ability: query.ability || "",
        terrain: query.terrain || "",
        conditions: query.conditions || "",
        style: query.style || "",
        feel: query.feel || ""
    }).map(toSummary);

    res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=600");
    res.status(200).json({
        total: products.length,
        recommendationActive: hasRecommendationInputs(query),
        activePreferences: describeActivePreferences(query),
        products: products
    });
};
