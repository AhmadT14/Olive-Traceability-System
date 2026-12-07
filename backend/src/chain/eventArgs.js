import { Indexed } from "ethers";

// Turns parsed event args into a name-to-string object, using the hash for indexed values.
export function eventArgsToObject({ fragment, args }) {
  return Object.fromEntries(
    fragment.inputs.map((input, index) => {
      const value = args[index];
      return [
        input.name,
        Indexed.isIndexed(value) ? value.hash : String(value),
      ];
    }),
  );
}
