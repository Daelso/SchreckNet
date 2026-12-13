const jwt = require("jsonwebtoken");
const rateLimit = require("express-rate-limit");
const Users = require("./models/Users");

//Other imports above

const limiter = rateLimit({
  windowMs: 900000, //15 min
  max: 5, //login attempts
  message: "Rate limit exceeded, please wait 15 minutes and try again!",
});

const postLimiter = rateLimit({
  windowMs: 300000, //15 min
  max: 20, //login attempts
  message: "Rate limit exceeded, please wait 15 minutes and try again!",
});

const getLimiter = rateLimit({
  windowMs: 300000, //5 min
  max: 450, //attempts
  message: "Rate limit exceeded, please wait 5 minutes and try again!",
});

// Blocks the route unless the caller is logged in.
const authenticateToken = async (req, res, next) => {
  let user;
  try {
    user = await getCurrentUser(req, res);
  } catch (err) {
    console.log(err);
    return res.sendStatus(500);
  }
  if (!user) {
    return res.sendStatus(401);
  }
  req.currentUser = user;
  return next();
};

// Use after authenticateToken. Reads the DB rather than the token, because a
// token issued before activation still says activated: 0.
const requireActivated = async (req, res, next) => {
  try {
    const row = await Users.findByPk(req.currentUser.id, {
      attributes: ["activated"],
    });
    if (!row || row.activated !== 1) {
      return res
        .status(403)
        .send(
          "Activate your account to post or update game listings. Use the link we emailed you, or re-send it from the homepage."
        );
    }
    return next();
  } catch (err) {
    console.log(err);
    return res.status(500).send("Server Error");
  }
};

// Limits routes that send email (register, forgot password, resend activation).
const emailLimiter = rateLimit({
  windowMs: 900000, //15 min
  max: 10,
  message: "Too many requests, please wait 15 minutes and try again!",
});

// Activation asks for the sign-up password; this caps guessing.
const activationLimiter = rateLimit({
  windowMs: 900000, //15 min
  max: 10,
  message: "Too many attempts, please wait 15 minutes and try again!",
});

// Account deletion asks for the password, so only wrong-password answers (403)
// count. Everything else is skipped, so this protects the password and nothing
// else. Separate from the login limiter so failed deletes don't block login.
const deleteLimiter = rateLimit({
  windowMs: 900000, //15 min
  max: 5,
  skipSuccessfulRequests: true,
  requestWasSuccessful: (req, res) => res.statusCode !== 403,
  message: "Too many attempts, please wait 15 minutes and try again!",
});

// Same options on set and clear, or browsers keep the old cookie.
// Lax keeps the cookies off cross-site POSTs (form CSRF); the SPA is same-site.
const COOKIE_OPTIONS = { secure: true, httpOnly: true, sameSite: "Lax" };

const setAccessCookie = (res, user) => {
  const token = jwt.sign(
    {
      username: user.username,
      email: user.email,
      id: user.id,
      activated: user.activated,
      tv: user.tv ?? 0,
    },
    process.env.ACCESS_TOKEN_SECRET,
    { expiresIn: "5m" }
  );
  res.cookie("access", token, { ...COOKIE_OPTIONS, maxAge: 300000 });
};

const clearAuthCookies = (res) => {
  res.clearCookie("access", COOKIE_OPTIONS);
  res.clearCookie("refresh", COOKIE_OPTIONS);
};

// A token stays valid only while its user still exists, its tv matches the
// user's token_version, and its email matches the account. The email check
// stops a deleted user's token from working if MySQL gives that user_id to
// a new sign-up. Tokens issued before tv existed count as 0.
const tokenIsCurrent = async (payload) => {
  if (!payload || payload.id == null) return false;
  const row = await Users.findByPk(payload.id, {
    attributes: ["token_version", "email"],
  });
  return (
    Boolean(row) &&
    row.token_version === (payload.tv ?? 0) &&
    row.email === payload.email
  );
};

// Returns the logged-in user, or null. Never sends a response, so routes that
// allow anonymous traffic can call it safely. Both tokens are checked against
// the users table, so deleting an account or resetting a password ends every
// session at once. Falls back to the refresh cookie and reissues the access
// cookie when needed. Bad, expired or stale tokens return null; database
// errors THROW, so callers must catch them and must not treat them as
// "logged out" (a /new route would save the character with created_by null).
const getCurrentUser = async (req, res) => {
  const { access, refresh } = req.cookies || {};

  if (access) {
    let payload = null;
    try {
      payload = jwt.verify(access, process.env.ACCESS_TOKEN_SECRET);
    } catch (err) {
      // Expired or invalid: try the refresh token below.
    }
    if (payload && (await tokenIsCurrent(payload))) return payload;
  }

  if (!refresh) return null;

  let user;
  try {
    user = jwt.verify(refresh, process.env.REFRESH_TOKEN_SECRET);
  } catch (err) {
    return null;
  }
  if (!(await tokenIsCurrent(user))) {
    clearAuthCookies(res);
    return null;
  }
  setAccessCookie(res, user);
  return user;
};

// CSRF backstop for cookies issued before SameSite=Lax: browsers send Origin
// on cross-site POSTs, so refuse writes from any site that isn't us.
const SAFE_METHODS = ["GET", "HEAD", "OPTIONS"];
const rejectCrossSiteWrites = (allowedOrigins) => (req, res, next) => {
  const origin = req.headers.origin;
  if (SAFE_METHODS.includes(req.method) || !origin) return next();
  let host;
  try {
    host = new URL(origin).host;
  } catch (err) {
    return res.status(403).send("Cross-site request blocked");
  }
  if (host === req.headers.host || allowedOrigins.includes(origin)) {
    return next();
  }
  return res.status(403).send("Cross-site request blocked");
};

const ALLOWED_IMAGE_HOSTS = ["i.imgur.com", "imgur.com"];

// Character portraits: https imgur image links only, anything else is dropped.
const sanitizeImageLink = (urlString) => {
  try {
    const url = new URL(urlString);
    const isImageFile = /\.(jpg|jpeg|png|gif|webp)$/i.test(url.pathname);
    if (
      url.protocol === "https:" &&
      ALLOWED_IMAGE_HOSTS.includes(url.hostname) &&
      isImageFile
    ) {
      return url.toString();
    }
    return null;
  } catch (err) {
    return null;
  }
};

module.exports = {
  authenticateToken,
  requireActivated,
  getCurrentUser,
  sanitizeImageLink,
  limiter,
  postLimiter,
  getLimiter,
  emailLimiter,
  activationLimiter,
  deleteLimiter,
  COOKIE_OPTIONS,
  setAccessCookie,
  clearAuthCookies,
  rejectCrossSiteWrites,
};
