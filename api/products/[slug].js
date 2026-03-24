const { findProductBySlug } = require("../../lib/catalog");

module.exports = function handler(req, res) {
    if (req.method !== "GET") {
        res.status(405).json({ error: "Method not allowed" });
        return;
    }

    const slugValue = Array.isArray(req.query.slug) ? req.query.slug[0] : req.query.slug;
    const product = findProductBySlug(slugValue);

    if (!product) {
        res.status(404).json({ error: "Product not found" });
        return;
    }

    res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=600");
    res.status(200).json(product);
};
