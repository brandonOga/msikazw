import { db, emailOf, endpoint, HttpError, requireAdmin, SELLER_COLUMNS, sellerEmail, trySendEmail } from '../_server.js'

/** POST { sellerId, reviewNotes? }: an admin approves a shop and the owner is emailed. */
export default endpoint('POST', async req => {
  await requireAdmin(req)
  const { sellerId, reviewNotes } = req.body || {}
  if (!sellerId) throw new HttpError(400, 'Missing sellerId')

  const update: Record<string, unknown> = { status: 'approved', approved_at: new Date().toISOString() }
  if (reviewNotes) update.review_notes = reviewNotes
  const { data: seller, error } = await db().from('sellers').update(update).eq('id', sellerId).select(SELLER_COLUMNS).maybeSingle()
  if (error) throw error
  if (!seller) throw new HttpError(404, 'Shop not found')

  // Only lifts buyers, so an admin who also has a shop stays an admin
  const { error: roleError } = await db().from('profiles').update({ role: 'seller' }).eq('id', seller.user_id).eq('role', 'buyer')
  if (roleError) throw roleError

  const to = await emailOf(seller.user_id)
  return { ok: true, emailed: !!to && await trySendEmail({ to, ...sellerEmail('approved', seller) }) }
})
