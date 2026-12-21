import { db, endpoint, HttpError, requireUser, SELLER_COLUMNS, sellerEmail, trySendEmail } from './_server.js'

/** POST: emails the logged-in person about the shop they just sent in. Nothing in the request is used. */
export default endpoint('POST', async req => {
  const me = await requireUser(req)
  const { data: seller, error } = await db()
    .from('sellers').select(SELLER_COLUMNS).eq('user_id', me.id)
    .order('created_at', { ascending: false }).limit(1).maybeSingle()
  if (error) throw error
  if (!seller) throw new HttpError(404, 'You have no shop application.')
  // Shops can be approved the moment they arrive (dashboard setting)
  const kind = seller.status === 'approved' ? 'approved' : 'received'
  return { sent: !!me.email && await trySendEmail({ to: me.email, ...sellerEmail(kind, seller) }) }
})
