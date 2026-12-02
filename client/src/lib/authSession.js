export async function logoutWithConfirmation(request, onConfirmed) {
  await request('/api/auth/logout', {})
  onConfirmed()
}
