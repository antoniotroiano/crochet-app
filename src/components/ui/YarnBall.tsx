import type { SVGProps } from 'react'

/** Garnknäuel im Stil der Lucide-Icons (24er Raster, Linie, runde Enden); Größe über `size`. */
export default function YarnBall({
  size = 24,
  ...rest
}: SVGProps<SVGSVGElement> & { size?: number }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      <circle cx="11" cy="11" r="8" />
      <path d="M4.2 8.5c3.6 1.6 8.4 1.6 13.6-.4" />
      <path d="M3.4 12.8c4.6 1.7 10.2 1.5 15.2-1.4" />
      <path d="M5.2 16.6c3.4.6 7.4-.2 10.6-2.2" />
      <path d="M17.5 17.5c1.4 1.2 2.7 2.6 3 4" />
      <path d="M20.5 21.5c-.9.2-1.8-.1-2.2-.7" />
    </svg>
  )
}
