// A decorative parametric surface. The curves carry no data.
const strands = Array.from({ length: 72 }, (_, i) => {
  const t = i / 71
  return `M-20 ${200 + t * 125} C160 ${95 + t * 210} 230 ${400 - t * 365} 408 ${135 + t * 58} S610 ${-34 + t * 438} 825 ${138 - t * 159}`
})
export function Wave() {
  return (
    <svg className="wave" viewBox="0 0 780 310" preserveAspectRatio="none" aria-hidden>
      <defs>
        <linearGradient id="sea">
          <stop stopColor="#11769b" stopOpacity="0" />
          <stop offset=".28" stopColor="#189daa" />
          <stop offset=".59" stopColor="#3bffca" />
          <stop offset=".83" stopColor="#adff97" />
          <stop offset="1" stopColor="#41fdce" />
        </linearGradient>
        <pattern id="dots" width="22" height="22" patternUnits="userSpaceOnUse">
          <circle cx="1" cy="1" r=".8" fill="#79c9c9" opacity=".35" />
        </pattern>
        <radialGradient id="halo">
          <stop stopColor="#42fbcc" stopOpacity=".22" />
          <stop offset="1" stopColor="#0e5d59" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect x="115" width="700" height="310" fill="url(#dots)" />
      <ellipse cx="533" cy="127" rx="320" ry="155" fill="url(#halo)" />
      <g fill="none" stroke="url(#sea)">
        {strands.map((d, i) => (
          <path
            key={i}
            d={d}
            opacity={0.3 + 0.49 * Math.pow(Math.cos(i * 0.051), 2)}
            strokeWidth={i % 9 === 0 ? 1.35 : 0.8}
          />
        ))}
      </g>
      {([
        [245, 62],
        [692, 232],
        [509, 267],
        [397, 31],
        [741, 83],
      ] as const).map(([x, y]) => (
        <path key={x} d={`M${x - 4} ${y}h8m-4 -4v8`} stroke="#c0ffec" opacity=".58" />
      ))}
    </svg>
  )
}
