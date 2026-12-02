export function matchesProductSearch(product, search) {
  const term = String(search || '').trim().toLowerCase();
  if (!term) return true;

  const searchableText = [
    product?.nome,
    product?.title,
    product?.time,
    product?.time_nome,
    product?.categoria,
    product?.categoria_slug,
  ]
    .map((value) => String(value || '').toLowerCase())
    .join(' ');

  return searchableText.includes(term);
}
