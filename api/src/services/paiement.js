const cle = process.env.STRIPE_SECRET_KEY;
const stripe = cle ? require('stripe')(cle) : null;

async function encaisser(montant, numeroCommande, { simulerRefus = false } = {}) {
  if (!stripe) {
    if (simulerRefus) return { accepte: false, reference: null };
    return { accepte: true, reference: `simule_${Date.now()}` };
  }
  try {
    const intent = await stripe.paymentIntents.create({
      amount: Math.round(montant * 100),
      currency: 'eur',
      payment_method: simulerRefus ? 'pm_card_chargeDeclined' : 'pm_card_visa',
      confirm: true,
      automatic_payment_methods: { enabled: true, allow_redirects: 'never' },
      description: `CaféClic ${numeroCommande}`,
    });
    return { accepte: intent.status === 'succeeded', reference: intent.id };
  } catch (err) {
    return { accepte: false, reference: null, erreur: err.message };
  }
}

async function rembourser(reference) {
  if (!stripe || !reference || reference.startsWith('simule_')) return { rembourse: true };
  const remboursement = await stripe.refunds.create({ payment_intent: reference });
  return { rembourse: remboursement.status === 'succeeded' || remboursement.status === 'pending' };
}

module.exports = { encaisser, rembourser };
