export function normalizeCatalogValue(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function isBrasileiraoCategory(category) {
  return [category?.nome, category?.name, category?.slug]
    .filter(Boolean)
    .some((value) => {
      const normalized = normalizeCatalogValue(value);
      return normalized === "brasileirao" || normalized === "brasileiros";
    });
}

export function getVisibleSubcategories(category, subcategories) {
  if (!isBrasileiraoCategory(category)) return subcategories;

  return subcategories.filter((subcategory) =>
    [subcategory?.nome, subcategory?.name, subcategory?.slug]
      .filter(Boolean)
      .some((value) => normalizeCatalogValue(value) === "serie-a"),
  );
}
