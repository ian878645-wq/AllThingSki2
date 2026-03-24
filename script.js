(function () {
    function setValueIfPresent(element, value) {
        if (!element || !value) {
            return;
        }

        element.value = value;
    }

    document.addEventListener("DOMContentLoaded", function () {
        const params = new URLSearchParams(window.location.search);
        const filtersDisclosure = document.getElementById("home-filters");
        const hasExtraFilters = Boolean(
            params.get("skillLevel") ||
            params.get("skiType") ||
            params.get("brand")
        );

        setValueIfPresent(document.getElementById("search-bar"), params.get("q"));
        setValueIfPresent(document.getElementById("dropdown1"), params.get("skillLevel"));
        setValueIfPresent(document.getElementById("dropdown2"), params.get("skiType"));
        setValueIfPresent(document.getElementById("dropdown3"), params.get("brand"));

        if (filtersDisclosure && hasExtraFilters) {
            filtersDisclosure.open = true;
        }
    });
}());
