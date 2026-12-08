import { useQuery } from "@tanstack/react-query";

// A GET through React Query: `key` is the query key (an array; null skips the
// request) and `load` an api/ function. `loading` is also true while data
// that is already shown loads again. `options` go to useQuery.
export function useLoad(key, load, options) {
  const query = useQuery({
    queryKey: key ?? ["off"],
    queryFn: () => load(),
    enabled: key !== null,
    ...options,
  });
  return {
    data: query.data ?? null,
    error: query.isFetching ? null : query.error,
    loading: query.isFetching,
    reload: () => query.refetch(),
  };
}
