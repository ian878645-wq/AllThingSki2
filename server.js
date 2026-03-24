const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const { URL } = require("node:url");
const {
    describeActivePreferences,
    filterProducts,
    findProductBySlug,
    hasRecommendationInputs,
    toSummary
} = require("./lib/catalog");

const rootDir = __dirname;
const port = Number(process.env.PORT) || 4173;
const mimeTypes = {
    ".avif": "image/avif",
    ".css": "text/css; charset=utf-8",
    ".html": "text/html; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".png": "image/png",
    ".svg": "image/svg+xml",
    ".txt": "text/plain; charset=utf-8"
};

function sendJson(res, statusCode, payload) {
    res.writeHead(statusCode, {
        "Cache-Control": "no-store",
        "Content-Type": "application/json; charset=utf-8"
    });
    res.end(JSON.stringify(payload, null, 2));
}

function normalizeStaticPath(requestPath) {
    const pathname = decodeURIComponent(requestPath.split("?")[0]);
    const withDefault = pathname === "/" ? "/index.html" : pathname;
    const normalized = path.normalize(withDefault)
        .replace(/^(\.\.[\\/])+/, "")
        .replace(/^[\\/]+/, "");
    return path.join(rootDir, normalized);
}

function handleApi(req, res, url) {
    if (req.method !== "GET") {
        sendJson(res, 405, { error: "Method not allowed" });
        return true;
    }

    if (url.pathname === "/api/products") {
        const query = Object.fromEntries(url.searchParams.entries());
        const filters = {
            q: query.q || "",
            skillLevel: query.skillLevel || "",
            skiType: query.skiType || "",
            brand: query.brand || "",
            ability: query.ability || "",
            terrain: query.terrain || "",
            conditions: query.conditions || "",
            style: query.style || "",
            feel: query.feel || ""
        };
        const products = filterProducts(filters).map(toSummary);

        sendJson(res, 200, {
            total: products.length,
            recommendationActive: hasRecommendationInputs(filters),
            activePreferences: describeActivePreferences(filters),
            products: products
        });
        return true;
    }

    if (url.pathname.startsWith("/api/products/")) {
        const slug = decodeURIComponent(url.pathname.slice("/api/products/".length));
        const product = findProductBySlug(slug);

        if (!product) {
            sendJson(res, 404, { error: "Product not found" });
            return true;
        }

        sendJson(res, 200, product);
        return true;
    }

    return false;
}

function handleStatic(req, res, url) {
    const filePath = normalizeStaticPath(url.pathname);

    if (!filePath.startsWith(rootDir)) {
        sendJson(res, 403, { error: "Forbidden" });
        return;
    }

    fs.stat(filePath, function (statError, stats) {
        if (statError || !stats.isFile()) {
            sendJson(res, 404, { error: "Not found" });
            return;
        }

        const extension = path.extname(filePath).toLowerCase();
        const stream = fs.createReadStream(filePath);

        res.writeHead(200, {
            "Cache-Control": extension === ".html" ? "no-store" : "public, max-age=300",
            "Content-Type": mimeTypes[extension] || "application/octet-stream"
        });

        stream.pipe(res);
        stream.on("error", function () {
            if (!res.headersSent) {
                sendJson(res, 500, { error: "Unable to read file" });
            } else {
                res.destroy();
            }
        });
    });
}

const server = http.createServer(function (req, res) {
    const url = new URL(req.url, "http://localhost");

    if (handleApi(req, res, url)) {
        return;
    }

    handleStatic(req, res, url);
});

if (require.main === module) {
    server.listen(port, function () {
        console.log("AllThingsSki local server running at http://localhost:" + port);
    });
}

module.exports = server;
