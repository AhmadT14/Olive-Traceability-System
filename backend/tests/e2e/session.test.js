import {
  addWallet,
  address,
  as,
  call,
  check,
  section,
  sendPrepared,
} from "./support.js";

async function session() {
  const farmer = await as("FARMER");
  const admin = await as("ADMIN");
  check("farmer is not an admin, admin is", !farmer.isAdmin && admin.isAdmin);

  const seconds = (Date.parse(farmer.expiresAt) - Date.now()) / 1000;
  check(
    "token expiry is about an hour away",
    seconds > 3000 && seconds <= 3600,
  );

  const me = await call("FARMER", "GET", "/auth/me");
  check(
    "/auth/me returns roles, isAdmin and the same expiry",
    me.status === 200 &&
      me.body.roles.includes("FARMER") &&
      me.body.isAdmin === false &&
      me.body.expiresAt === farmer.expiresAt,
  );
}

async function admins() {
  const wallet = await addWallet("SECOND_ADMIN");
  const change = "/admin/admins/prepare-change";
  const target = (action, who = wallet.address) => ({ address: who, action });
  const listed = async () =>
    (await call("ADMIN", "GET", "/admin/admins")).body.admins;
  const isListed = async () =>
    (await listed()).some((admin) => admin.address === wallet.address);
  const me = async () => (await call("SECOND_ADMIN", "GET", "/auth/me")).body;

  check(
    "the deployed admin is the owner",
    (await as("ADMIN")).isOwner === true &&
      (await listed()).find((admin) => admin.isOwner)?.address ===
        address("ADMIN"),
  );
  check(
    "a wallet that is not an admin cannot list admins (403)",
    (await call("SECOND_ADMIN", "GET", "/admin/admins")).status === 403,
  );

  await sendPrepared("add admin", "ADMIN", change, target("add"));
  const added = await me();
  check(
    "the owner adds an admin",
    (await isListed()) && added.isAdmin === true && added.isOwner === false,
    JSON.stringify(added),
  );
  const again = await call("ADMIN", "POST", change, target("add"));
  check(
    "adding the same admin again is a 409",
    again.status === 409 && again.body.code === "ALREADY_ADMIN",
    JSON.stringify(again.body),
  );
  const byAdmin = await call(
    "SECOND_ADMIN",
    "POST",
    change,
    target("add", address("MILL")),
  );
  check(
    "an admin who is not the owner cannot add admins (403)",
    byAdmin.status === 403 && byAdmin.body.code === "NOT_OWNER",
    JSON.stringify(byAdmin.body),
  );
  const owner = await call(
    "ADMIN",
    "POST",
    change,
    target("remove", address("ADMIN")),
  );
  check(
    "the owner cannot be removed (409)",
    owner.status === 409 && owner.body.code === "OWNER_CANNOT_BE_REMOVED",
    JSON.stringify(owner.body),
  );

  await sendPrepared("step down", "SECOND_ADMIN", change, target("remove"));
  check(
    "an admin can step down",
    !(await isListed()) && (await me()).isAdmin === false,
  );

  await sendPrepared("add admin again", "ADMIN", change, target("add"));
  await sendPrepared("remove admin", "ADMIN", change, target("remove"));
  check("the owner removes an admin", !(await isListed()));
}

section("login", session);
section("admins", admins);
