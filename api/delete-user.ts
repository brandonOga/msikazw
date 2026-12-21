import { db, endpoint, HttpError, requireAdmin } from './_server.js'

/** POST { userId }: an admin deletes someone's account. Their profile goes with it. */
export default endpoint('POST', async req => {
  const me = await requireAdmin(req)
  const { userId } = req.body || {}
  if (typeof userId !== 'string' || !userId) throw new HttpError(400, 'Choose an account to delete.')
  if (userId === me.id) throw new HttpError(400, "You can't delete your own account here.")
  const { error } = await db().auth.admin.deleteUser(userId)
  if (error) throw error
  return { deleted: true }
})
