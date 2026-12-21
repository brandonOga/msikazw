import { db, emailOf, endpoint, HttpError, requireAdmin, SELLER_COLUMNS, sellerEmail, trySendEmail } from '../_server.js'

/** POST { sellerId, reason? }: an admin turns down a shop and the owner is emailed. */
export default endpoint('POST', async req => {
  await requireAdmin(req)
  const { sellerId, reason } = req.body || {}
  if (!sellerId) throw new HttpError(400, 'Missing sellerId')

  const update: Record<string, unknown> = { status: 'rejected' }
  if (reason) update.review_notes = reason
  const { data: seller, error } = await db().from('sellers').update(update).eq('id', sellerId).select(SELLER_COLUMNS).maybeSingle()
  if (error) throw error
  if (!seller) throw new HttpError(404, 'Shop not found')

  const to = await emailOf(seller.user_id)
  return { ok: true, emailed: !!to && await trySendEmail({ to, ...sellerEmail('rejected', seller, reason) }) }
})
