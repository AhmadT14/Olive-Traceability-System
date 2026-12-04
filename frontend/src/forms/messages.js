// What a form says about a wrong value. On its own, so the public texts can
// list them without loading Zod.
export const MESSAGES = {
  required: "This field is required.",
  number: "Enter a number.",
  positive: "Enter a number greater than 0.",
  notNegative: "Enter zero or more.",
  whole: "Enter a whole number.",
  email: "Enter a valid email address.",
  tooLong: "Use at most {{max}} characters.",
};
