import { Wallet } from "ethers";
import {
  API_URL,
  address,
  api,
  call,
  check,
  section,
  sendPrepared,
  signIn,
} from "./support.js";

async function signupAndRoles() {
  const wallet = Wallet.createRandom();
  const applicant = await signIn(wallet, "applicant");
  const asApplicant = (method, path, body) =>
    api(method, path, { token: applicant.token, body });
  const rolesOf = async () =>
    (await api("GET", `/participants/${wallet.address}/roles`)).body.roles ??
    [];

  check(
    "a new wallet signs in with no roles",
    applicant.roles.length === 0 && (await rolesOf()).length === 0,
    JSON.stringify(applicant),
  );

  const profile = {
    name: `E2E Mill ${wallet.address.slice(2, 8)}`,
    contactPhone: "+970 59 000 0099",
    email: "e2e-mill@example.test",
    address: "Industrial zone 4",
    location: "Jenin",
    details: {
      facilityName: "E2E Mill",
      processingCapacity: 3000,
      certificationDetails: "ISO 22000",
    },
  };
  const upload = await fetch(`${API_URL}/attachments`, {
    method: "POST",
    headers: {
      "Content-Type": "application/pdf",
      "X-File-Name": "licence.pdf",
      Authorization: `Bearer ${applicant.token}`,
    },
    body: Buffer.from(`%PDF-1.4
% E2E licence ${wallet.address}
%%EOF
`),
  });
  const stored = await upload.json();
  check(
    "a wallet without a role uploads its PDF licence certificate",
    upload.status === 201 && /^[0-9a-f]{64}$/.test(stored.sha256),
    `${upload.status} ${JSON.stringify(stored)}`,
  );
  const licenseCertificate = { name: "licence.pdf", sha256: stored.sha256 };
  const applied = await asApplicant("POST", "/registration-applications", {
    role: "MILL",
    profile,
    licenseCertificate,
  });
  const applicationId = applied.body.application?.id;
  check(
    "the wallet applies for the MILL role",
    applied.status === 201 && applied.body.application?.status === "pending",
    `${applied.status} ${JSON.stringify(applied.body)}`,
  );
  check(
    "a second application while one is pending is a 409",
    (
      await asApplicant("POST", "/registration-applications", {
        role: "MILL",
        profile,
        licenseCertificate,
      })
    ).status === 409,
  );

  const path = `/admin/registration-applications/${applicationId}`;
  const { txHash } = await sendPrepared(
    "approval",
    "ADMIN",
    `${path}/prepare-approval`,
  );
  const approved = await call("ADMIN", "POST", `${path}/approve`, { txHash });
  check(
    "the admin approves it with a mined role grant",
    approved.status === 200 &&
      approved.body.application?.status === "approved" &&
      approved.body.application?.reviewedBy?.toLowerCase() ===
        address("ADMIN").toLowerCase(),
    `${approved.status} ${JSON.stringify(approved.body)}`,
  );
  check(
    "the roles route shows the granted role",
    (await rolesOf()).includes("MILL"),
  );
  check(
    "approving again is a 409",
    (await call("ADMIN", "POST", `${path}/approve`, { txHash })).status === 409,
  );

  const mine = await asApplicant("GET", "/registration-applications/me");
  check(
    "the applicant sees the application approved",
    mine.body.application?.id === applicationId &&
      mine.body.application?.status === "approved",
    JSON.stringify(mine.body),
  );

  const logout = await asApplicant("POST", "/auth/logout");
  const after = await asApplicant("GET", "/auth/me");
  check(
    "after sign-out the token is rejected",
    logout.status === 204 &&
      after.status === 401 &&
      after.body.error === "session signed out",
    `${logout.status} ${after.status} ${JSON.stringify(after.body)}`,
  );
}

section("signup and roles", signupAndRoles);
