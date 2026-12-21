import { db, endpoint, HttpError, requireUser, SELLER_COLUMNS, tellAdmins } from './_server.js'

/**
 * POST: emails the admins about a shop application.
 *   A seller sends nothing: it's about their own shop, once.
 *   An admin can send { sellerId } to email everyone again.
 */
export default endpoint('POST', async req => {
  const me = await requireUser(req)
  const again = me.role === 'admin' && req.body?.sellerId
  const find = db().from('sellers').select(SELLER_COLUMNS)
  const { data: seller, error } = await (again ? find.eq('id', req.body.sellerId) : find.eq('user_id', me.id))
    .order('created_at', { ascending: false }).limit(1).maybeSingle()
  if (error) throw error
  if (!seller) throw new HttpError(404, 'Shop application not found')
  if (!again && seller.notify_attempts) return { adminCount: 0, skipped: 'already-sent' }
  const adminCount = await tellAdmins(seller)
  if (again && !adminCount) throw new HttpError(502, "The email couldn't be sent.")
  return { adminCount }
})
