import { describe, expect, it, vi } from "vitest";

const estimateGas = vi.fn();
vi.mock("../../src/chain/contracts.js", () => ({
  provider: { estimateGas: (...args) => estimateGas(...args) },
}));

const { prepareTransaction } =
  await import("../../src/services/transaction.js");

const FROM = "0x00000000000000000000000000000000000000aa";
const TO = "0x00000000000000000000000000000000000000bb";

describe("prepareTransaction", () => {
  it("simulates from the caller with no value and returns the gas estimate", async () => {
    estimateGas.mockResolvedValue(21_000n);
    const prepared = await prepareTransaction({ address: FROM }, TO, "0x1234");
    expect(estimateGas).toHaveBeenCalledWith({
      to: TO,
      data: "0x1234",
      value: "0x0",
      from: FROM,
    });
    expect(prepared).toEqual({
      to: TO,
      data: "0x1234",
      value: "0x0",
      from: FROM,
      chainId: 31337,
      gas: "0x5208",
    });
  });

  it("turns a contract revert into a 409", async () => {
    estimateGas.mockRejectedValue(
      Object.assign(new Error("reverted"), {
        code: "CALL_EXCEPTION",
        reason: "batch not listed",
      }),
    );
    await expect(
      prepareTransaction({ address: FROM }, TO, "0x"),
    ).rejects.toMatchObject({
      status: 409,
      message: "transaction would fail: batch not listed",
    });
  });
});
