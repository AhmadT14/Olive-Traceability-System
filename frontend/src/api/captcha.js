// API.md "Rate limits and CAPTCHA": after a few batch lookups the backend
// answers CAPTCHA_REQUIRED until one request brings a solved hCaptcha token.
// That token lets the whole browser through for a minute, so however many
// requests were refused together, the check is shown once.
export const CAPTCHA_HEADER = "X-Captcha-Token";
const REQUIRED = "CAPTCHA_REQUIRED";
const UNAVAILABLE = "CAPTCHA_UNAVAILABLE";

const codeOf = (res) => res.data && res.data.code;
export const needsCaptcha = (res) => codeOf(res) === REQUIRED;

// Shows the check and resolves to a token, or null when it was closed.
// `again` is true when the last token was refused. Set by CaptchaDialog.
let ask = async () => null;
export function setCaptchaHandler(fn) {
  ask = fn;
}

let solving = null;

// Runs `send(token)` again after the check and resolves to its answer, or
// null when the check was not passed.
export async function afterCaptcha(send) {
  if (solving) return (await solving) ? send() : null;
  let answer = null;
  async function solve() {
    let again = false;
    for (;;) {
      const token = await ask({ again });
      if (!token) return false;
      answer = await send(token);
      if (!needsCaptcha(answer)) return codeOf(answer) !== UNAVAILABLE;
      again = true;
    }
  }
  solving = solve();
  try {
    await solving;
  } finally {
    solving = null;
  }
  // Closed after a refused token: the refused answer is the error to show.
  return answer;
}
