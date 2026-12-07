import { ZeroAddress } from "ethers";

const ADDRESS = /^0x[0-9a-fA-F]{40}$/;

// Compares two addresses case-insensitively; false if either is not a string.
export function sameAddress(left, right) {
  return (
    typeof left === "string" &&
    typeof right === "string" &&
    left.toLowerCase() === right.toLowerCase()
  );
}

// Collects the distinct non-zero addresses found in event args, lowercased and sorted.
export function collectAddresses(events) {
  const found = new Set();
  for (const event of events) {
    for (const value of Object.values(event.args ?? {})) {
      if (typeof value !== "string" || !ADDRESS.test(value)) continue;
      const address = value.toLowerCase();
      if (address !== ZeroAddress) found.add(address);
    }
  }
  return [...found].sort();
}
