/**
 * A hay bale seen from the side, tied with two or three strings of twine.
 * Decorative: the radio label next to it carries the meaning.
 */
export function BaleIcon({ strings }: { strings: 2 | 3 }) {
  const twineX = strings === 2 ? [22, 42] : [17, 32, 47];

  return (
    <svg viewBox="0 0 64 40" width="64" height="40" aria-hidden="true" focusable="false">
      <rect x="2" y="6" width="60" height="30" rx="4" className="fill-hay" />
      <rect
        x="2"
        y="6"
        width="60"
        height="30"
        rx="4"
        fill="none"
        strokeWidth="1.5"
        className="stroke-hay-dark"
      />
      <g strokeWidth="1" strokeLinecap="round" className="stroke-hay-dark" opacity="0.55">
        <path d="M7 14h9M12 22h7M6 30h8M52 13h6M49 21h9M53 29h5M26 12h5M36 31h6M27 25h4" />
      </g>
      <g strokeWidth="2.5" strokeLinecap="round" className="stroke-twine">
        {twineX.map((x) => (
          <path key={x} d={`M${x} 6v30`} />
        ))}
      </g>
    </svg>
  );
}
