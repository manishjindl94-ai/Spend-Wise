import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <div className="grid place-items-center py-24 text-center">
      <p className="font-display text-5xl font-semibold text-brand">404</p>
      <p className="mt-3 text-muted">We could not find that page.</p>
      <Link to="/" className="mt-6 btn-primary">Back to overview</Link>
    </div>
  )
}
