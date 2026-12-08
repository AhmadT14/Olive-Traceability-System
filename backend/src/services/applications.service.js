import { hasAdminRole } from "../chain/reader.js";
import { AppError, forbidden, internalError } from "../errors.js";
import * as applicationRepository from "../db/repositories/registrationApplication.repository.js";
import {
  parseApplicationStatusQuery,
  parsePageQuery,
} from "../validation/parse.js";
import { toApplicationView } from "./applicationView.js";

export async function getMyApplication(user) {
  try {
    const [row] = await applicationRepository.findLatestByWallet(
      user.address.toLowerCase(),
    );
    return { application: row ? toApplicationView(row) : null };
  } catch (err) {
    throw internalError("application lookup failed", err);
  }
}

export async function listApplications(user, query) {
  const status = parseApplicationStatusQuery(query.status);
  const page = parsePageQuery(query);

  try {
    if (!(await hasAdminRole(user.address))) {
      throw forbidden("NOT_ADMIN", "caller is not a registry admin");
    }

    const [rows, total] = await Promise.all([
      applicationRepository.list({ status, ...page }),
      applicationRepository.countAll({ status }),
    ]);
    return { applications: rows.map(toApplicationView), total };
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw internalError("application lookup failed", err);
  }
}
