import { db, endpoint, requireAdmin, SELLER_COLUMNS, tellAdmins } from './_server.js'

/** POST: emails the admins again about every shop still waiting. Admins only. */
export default endpoint('POST', async req => {
  await requireAdmin(req)
  const { data, error } = await db().from('sellers').select(SELLER_COLUMNS).eq('status', 'pending').order('created_at', { ascending: false })
  if (error) throw error
  let reNotified = 0
  for (const seller of data ?? []) if (await tellAdmins(seller)) reNotified++
  return { reNotified, waiting: data?.length ?? 0 }
})
