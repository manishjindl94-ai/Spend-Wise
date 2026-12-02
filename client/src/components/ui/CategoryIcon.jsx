import { CATEGORIES } from '../../data/categories.js'

export default function CategoryIcon({ category, size = 40 }) {
  const { icon: Icon, color } = CATEGORIES[category] ?? CATEGORIES.Other
  return (
    <span
      className="grid shrink-0 place-items-center rounded-xl"
      style={{ width: size, height: size, background: `color-mix(in srgb, ${color} 14%, transparent)`, color }}
      aria-hidden="true"
    >
      <Icon size={size * 0.46} strokeWidth={2.2} />
    </span>
  )
}
