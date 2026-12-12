import { useQuery } from "@tanstack/react-query";
import { getCategories } from "../api/categories";
import i18n from "../i18n";

// The category lists from GET /categories, kept here once loaded, so labels
// can be read outside components (describeRecord, column lists). App loads
// them with useCategories and renders again when they arrive.
let lists = null;

export function useCategories() {
  const query = useQuery({
    queryKey: ["categories"],
    queryFn: async () => {
      const data = await getCategories();
      lists = data.categories;
      return lists;
    },
    staleTime: Infinity,
  });
  return {
    lists: query.data ?? lists,
    error: query.error,
    loading: query.isLoading,
  };
}

const labelOf = (value) => (i18n.language === "ar" ? value.ar : value.en);

// [{ value, label }] of one list, in the page's language; [] until loaded.
export function categoryOptions(field) {
  const list = lists && lists[field];
  if (!list) return [];
  return list.values.map((v) => ({ value: v.code, label: labelOf(v) }));
}

// The label of a saved code. Records saved before the categories hold free
// text, which is shown as it is.
export function categoryLabel(field, code) {
  const list = lists && lists[field];
  const value = list && list.values.find((v) => v.code === code);
  return value ? labelOf(value) : String(code);
}

// A code, or a list of codes, with the "other" text in place of "other".
export function categoryText(field, code, otherText) {
  const show = (c) =>
    c === "other" && otherText ? otherText : categoryLabel(field, c);
  return Array.isArray(code) ? code.map(show).join(", ") : show(code);
}
