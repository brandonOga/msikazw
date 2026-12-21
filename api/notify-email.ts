import type { VercelRequest } from '@vercel/node'
import { db, emailOf, endpoint, esc, HttpError, requireUser, trySendEmail, type Caller } from './_server.js'

/**
 * POST { event, id }. The request only says which order or quote it is about;
 * who gets the email and what it says come from the database.
 *   quote_requested  buyer asked for a quote      -> the seller
 *   quote_answered   seller answered it           -> the buyer
 *   order_placed     buyer placed an order        -> the buyer
 *   order_delivered  buyer confirmed the delivery -> the buyer
 */
const bye = '<p>Msika Team</p>'

async function quote(id: string) {
  const { data } = await db()
    .from('quotations')
    .select('buyer_id, buyer_name, product_name, quantity, status, products(sellers(user_id, business_name))')
    .eq('id', id).maybeSingle()
  if (!data) throw new HttpError(404, 'Quote not found')
  const product = data.products as unknown as { sellers: { user_id: string; business_name: string } | null } | null
  return { ...data, seller: product?.sellers ?? null }
}

async function order(id: string, me: Caller) {
  const { data } = await db().from('orders').select('id, buyer_id, name, total, status').eq('id', id).eq('buyer_id', me.id).maybeSingle()
  if (!data) throw new HttpError(404, 'Order not found')
  return data
}

const ANSWERS: Record<string, [string, string]> = {
  accepted: ['Quote accepted', 'The seller accepted your request for a quote on'],
  declined: ['Quote declined', "The seller couldn't take on your request for a quote on"],
  replied: ['The seller replied', 'The seller replied to your request for a quote on'],
}

async function mailFor(event: string, id: string, me: Caller) {
  if (event === 'quote_requested') {
    const q = await quote(id)
    if (q.buyer_id !== me.id) throw new HttpError(404, 'Quote not found')
    return {
      to: q.seller && await emailOf(q.seller.user_id),
      subject: `New quote request: ${q.product_name}`,
      html: `<p>Hi ${esc(q.seller?.business_name)},</p><p><strong>${esc(q.buyer_name)}</strong> asked for a quote on <strong>${esc(q.product_name)}</strong> (quantity: ${esc(q.quantity || 1)}).</p><p>Log in to your dashboard to answer.</p>${bye}`,
    }
  }
  if (event === 'quote_answered') {
    const q = await quote(id)
    if (q.seller?.user_id !== me.id) throw new HttpError(404, 'Quote not found')
    const answer = ANSWERS[q.status]
    if (!answer) return null
    return {
      to: await emailOf(q.buyer_id),
      subject: `${answer[0]}: ${q.product_name}`,
      html: `<p>Hi ${esc(q.buyer_name)},</p><p>${answer[1]} <strong>${esc(q.product_name)}</strong>.</p><p>Log in to Msika to see the details.</p>${bye}`,
    }
  }
  if (event === 'order_placed') {
    const o = await order(id, me)
    return {
      to: me.email,
      subject: `We've got your order #${o.id}`,
      html: `<p>Hi ${esc(o.name)},</p><p>Your order <strong>#${esc(o.id)}</strong> has been placed.</p><p>Total: $${Number(o.total).toFixed(2)}</p><p>We'll keep you posted as it moves.</p>${bye}`,
    }
  }
  if (event === 'order_delivered') {
    const o = await order(id, me)
    if (o.status !== 'delivered') return null
    return {
      to: me.email,
      subject: `Delivery confirmed for order #${o.id}`,
      html: `<p>Hi ${esc(o.name)},</p><p>You confirmed that order <strong>#${esc(o.id)}</strong> arrived, so the seller is being paid. Thank you for shopping on Msika.</p>${bye}`,
    }
  }
  throw new HttpError(400, 'Unknown event')
}

export default endpoint('POST', async (req: VercelRequest) => {
  const me = await requireUser(req)
  const { event, id } = req.body || {}
  if (typeof event !== 'string' || typeof id !== 'string') throw new HttpError(400, 'Missing event or id')
  const mail = await mailFor(event, id, me)
  if (!mail?.to) return { sent: false }
  return { sent: await trySendEmail({ ...mail, to: mail.to }) }
})
