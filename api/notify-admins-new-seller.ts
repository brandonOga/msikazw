import { db, endpoint, HttpError, requireAdmin, SELLER_COLUMNS, tellAdmins } from './_server.js'

/**
 * POST { sellerId }: an admin emails every admin about a waiting shop again.
 * The first email goes out by itself when the shop applies (a notification
 * from the database, emailed by api/notification-email).
 */
export default endpoint('POST', async req => {
  await requireAdmin(req)
  const sellerId = req.body?.sellerId
  if (!sellerId) throw new HttpError(400, 'Missing sellerId')
  const { data: seller, error } = await db().from('sellers').select(SELLER_COLUMNS).eq('id', sellerId).maybeSingle()
  if (error) throw error
  if (!seller) throw new HttpError(404, 'Shop application not found')
  const adminCount = await tellAdmins(seller)
  if (!adminCount) throw new HttpError(502, "The email couldn't be sent.")
  return { adminCount }
})
