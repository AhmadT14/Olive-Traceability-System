const API_URL = process.env.API_URL ?? "http://localhost:3000";

export default async function setup() {
  const health = await fetch(`${API_URL}/health`).catch(() => null);
  if (health?.status !== 200) {
    throw new Error(
      `The backend at ${API_URL} is not answering. Start the stack first ` +
        "(docker compose up --build) and wait for it to settle.",
    );
  }
}
