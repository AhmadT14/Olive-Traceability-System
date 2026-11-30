export const likePattern = (text) => `%${text.replace(/[\\%_]/g, "\\$&")}%`;
