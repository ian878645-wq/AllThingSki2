const products = require("../data/products.js");
const engine = require("../data/catalog-engine.js");

function searchCatalog(filters) {
    return engine.searchProducts(products, filters || {});
}

function filterProducts(filters) {
    return searchCatalog(filters);
}

function findProductBySlug(slug) {
    return engine.findProductBySlug(products, slug);
}

function toSummary(product) {
    return engine.buildSummary(product);
}

module.exports = {
    describeActivePreferences: engine.describeActivePreferences,
    filterProducts,
    findProductBySlug,
    getBrandOptions: function () {
        return engine.getBrandOptions(products);
    },
    hasRecommendationInputs: engine.hasRecommendationInputs,
    products,
    searchCatalog,
    toSummary
};
