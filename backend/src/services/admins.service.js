import { getAddress, ZeroHash } from "ethers";
import { sameAddress } from "../chain/addresses.js";
import { registry } from "../chain/contracts.js";
import { getAdmins, getRegistryOwner, hasAdminRole } from "../chain/reader.js";
import { config } from "../config.js";
import { AppError, conflict, forbidden, internalError } from "../errors.js";
import { prepareAdminChangeSchema } from "../validation/admin.schemas.js";
import { parseBody } from "../validation/parse.js";
import { prepareTransaction } from "./transaction.js";

async function requireAdmin(user) {
  if (!(await hasAdminRole(user.address))) {
    throw forbidden("NOT_ADMIN", "caller is not a registry admin");
  }
}

export async function listAdmins(user) {
  try {
    await requireAdmin(user);
    const [admins, owner] = await Promise.all([
      getAdmins(),
      getRegistryOwner(),
    ]);
    return {
      admins: admins.map((address) => ({
        address,
        isOwner: sameAddress(address, owner),
      })),
    };
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw internalError("admin lookup failed", err);
  }
}

function adminCall(action, stepsDown) {
  if (action === "add") return "grantRole";
  return stepsDown ? "renounceRole" : "revokeRole";
}

export async function prepareAdminChange(user, body) {
  const parsed = parseBody(prepareAdminChangeSchema, body);
  const address = getAddress(parsed.address);
  const { action } = parsed;

  try {
    await requireAdmin(user);
    const [owner, targetIsAdmin] = await Promise.all([
      getRegistryOwner(),
      hasAdminRole(address),
    ]);
    const stepsDown = action === "remove" && sameAddress(address, user.address);

    if (!sameAddress(user.address, owner) && !stepsDown) {
      throw forbidden("NOT_OWNER", "caller is not the registry owner");
    }
    if (action === "add" && targetIsAdmin) {
      throw conflict("ALREADY_ADMIN", "wallet is already an admin");
    }
    if (action === "remove" && !targetIsAdmin) {
      throw conflict("DOES_NOT_HAVE_ROLE", "wallet is not an admin");
    }
    if (action === "remove" && sameAddress(address, owner)) {
      throw conflict(
        "OWNER_CANNOT_BE_REMOVED",
        "the owner cannot be removed as admin",
      );
    }

    const data = registry.interface.encodeFunctionData(
      adminCall(action, stepsDown),
      [ZeroHash, address],
    );
    return {
      address,
      action,
      transaction: await prepareTransaction(
        user,
        config.REGISTRY_ADDRESS,
        data,
      ),
    };
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw internalError("admin change failed", err);
  }
}
