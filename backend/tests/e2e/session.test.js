import { as, call, check, section } from "./support.js";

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

section("login", session);
