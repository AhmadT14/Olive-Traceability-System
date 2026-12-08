import { createContext, useContext } from "react";

// { mode: "light" | "dark", toggleMode }
export const ColorModeContext = createContext({
  mode: "light",
  toggleMode: () => {},
});

export const useColorMode = () => useContext(ColorModeContext);
