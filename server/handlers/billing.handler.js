const stripe = require("../stripe");
const query = require("../queries");
const utils = require("../utils");
const env = require("../env");

function isStripeConfigured() {
  return !!(stripe && env.STRIPE_PRICE_ID_PRO);
}

// TEMPORARY, pre-Stripe placeholder: with no payment provider wired up yet,
// upgrade/downgrade just flips the flag directly so the buttons are usable
// for demoing/testing the Pro experience. Once STRIPE_SECRET_KEY and
// STRIPE_PRICE_ID_PRO are set, these same routes switch to real Stripe
// Checkout/Billing Portal automatically -- no template or button changes needed.
async function placeholderSetPremium(req, res, is_premium) {
  await query.user.update({ id: req.user.id }, { is_premium });
  res.redirect("/settings");
}

async function createCheckoutSession(req, res) {
  if (!isStripeConfigured()) {
    await placeholderSetPremium(req, res, true);
    return;
  }

  const siteURL = utils.getSiteURL();

  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    customer: req.user.stripe_customer_id || undefined,
    customer_email: req.user.stripe_customer_id ? undefined : req.user.email,
    client_reference_id: String(req.user.id),
    line_items: [{ price: env.STRIPE_PRICE_ID_PRO, quantity: 1 }],
    success_url: `${siteURL}/settings`,
    cancel_url: `${siteURL}/settings`,
  });

  res.redirect(session.url);
}

async function createPortalSession(req, res) {
  if (!isStripeConfigured()) {
    await placeholderSetPremium(req, res, false);
    return;
  }

  if (!req.user.stripe_customer_id) {
    res.redirect("/settings");
    return;
  }

  const siteURL = utils.getSiteURL();

  const session = await stripe.billingPortal.sessions.create({
    customer: req.user.stripe_customer_id,
    return_url: `${siteURL}/settings`,
  });

  res.redirect(session.url);
}

async function setPremiumByCustomerId(customerId, is_premium, subscriptionId) {
  const user = await query.user.find({ stripe_customer_id: customerId });
  if (!user) return;

  await query.user.update(
    { id: user.id },
    {
      is_premium,
      ...(subscriptionId !== undefined && { stripe_subscription_id: subscriptionId }),
    }
  );
}

async function webhook(req, res) {
  if (!stripe || !env.STRIPE_WEBHOOK_SECRET) {
    res.status(503).send("Billing isn't configured on this server yet.");
    return;
  }

  let event;
  try {
    event = stripe.webhooks.constructEvent(
      req.body,
      req.headers["stripe-signature"],
      env.STRIPE_WEBHOOK_SECRET
    );
  } catch (err) {
    res.status(400).send(`Webhook signature verification failed.`);
    return;
  }

  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object;
      const userId = parseInt(session.client_reference_id);
      if (userId) {
        await query.user.update(
          { id: userId },
          {
            is_premium: true,
            stripe_customer_id: session.customer,
            stripe_subscription_id: session.subscription,
          }
        );
      }
      break;
    }
    case "customer.subscription.updated": {
      const subscription = event.data.object;
      const isActive = ["active", "trialing"].includes(subscription.status);
      await setPremiumByCustomerId(subscription.customer, isActive, subscription.id);
      break;
    }
    case "customer.subscription.deleted": {
      const subscription = event.data.object;
      await setPremiumByCustomerId(subscription.customer, false, null);
      break;
    }
  }

  res.json({ received: true });
}

module.exports = {
  createCheckoutSession,
  createPortalSession,
  webhook,
};
