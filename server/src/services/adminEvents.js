export function emitAdminAccountsChanged(request) {
  const io = request.app.get('io')
  if (!io) return
  io.to('role:super_admin').emit('admin:accounts:changed')
  io.to('state:admin').emit('admin:accounts:changed')
}
