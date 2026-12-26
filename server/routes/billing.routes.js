const { Router } = require("express");

const asyncHandler = require("../utils/asyncHandler");
const auth = require("../handlers/auth.handler");
const billing = require("../handlers/billing.handler");

const router = Router();

router.post(
  "/checkout",
  asyncHandler(auth.jwtPage),
  asyncHandler(billing.createCheckoutSession)
);

router.get(
  "/portal",
  asyncHandler(auth.jwtPage),
  asyncHandler(billing.createPortalSession)
);

module.exports = router;
