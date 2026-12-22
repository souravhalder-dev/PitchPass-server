import Stripe from "stripe";
import { env } from "../config/env";

export const stripe = env.STRIPE_SECRET_KEY
  ? new Stripe(env.STRIPE_SECRET_KEY)
  : null;

export function isStripeConfigured(): boolean {
  return Boolean(stripe && env.STRIPE_SECRET_KEY && !env.STRIPE_SECRET_KEY.includes("replace_me"));
}
