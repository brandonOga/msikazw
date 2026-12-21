import { db, emailOf, endpoint, requireAdmin } from '../_server.js'

/** GET: shops waiting for review, with their owners' emails. Admins only. */
export default endpoint('GET', async req => {
  await requireAdmin(req)
  const { data, error } = await db()
    .from('sellers')
    .select('id, user_id, business_name, reference_no, created_at, notify_attempts')
    .eq('status', 'pending')
    .order('created_at', { ascending: false })
  if (error) throw error
  return { sellers: await Promise.all((data ?? []).map(async s => ({ ...s, email: await emailOf(s.user_id) }))) }
})
