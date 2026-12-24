// A tapered set of curves with the same moving highlights as the app icon.
export function Ribbon({ id = 'sky', className = '' }) {
  const n = (v) => id + '-' + v;
  const paint = (v) => 'url(#' + n(v) + ')';
  const sparks = [
    [37, 111, 4],
    [72, 95, 6],
    [88, 121, 2],
    [113, 145, 3],
    [127, 117, 9],
    [152, 103, 3],
    [178, 54, 6],
    [184, 120, 4],
    [216, 74, 3],
    [226, 97, 11],
    [241, 60, 5],
    [264, 79, 3],
    [270, 111, 2],
    [283, 48, 3],
    [320, 59, 5],
    [173, 134, 2],
    [59, 150, 2],
    [137, 63, 2],
    [112, 78, 2],
  ];
  return (
    <svg
      className={'ribbon ' + className}
      viewBox="0 0 330 190"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={n('violet')} x1="0" y1=".7" x2=".95" y2=".3">
          <stop stopColor="#907fff" stopOpacity=".1" />
          <stop offset=".21" stopColor="#9983ff" stopOpacity=".64" />
          <stop offset=".4" stopColor="#8653f5" />
          <stop offset=".54" stopColor="#bbb3ff" />
          <stop offset=".73" stopColor="#8348ed" stopOpacity=".96" />
          <stop offset="1" stopColor="#d6c2ff" stopOpacity=".3" />
        </linearGradient>
        <linearGradient id={n('fine')}>
          <stop stopColor="#c6e4ff" stopOpacity="0" />
          <stop offset=".25" stopColor="#8a56f4" />
          <stop offset=".58" stopColor="#ccbaff" />
          <stop offset=".8" stopColor="#804dff" />
          <stop offset="1" stopColor="#8bc5ff" stopOpacity="0" />
        </linearGradient>
        <radialGradient id={n('glow')}>
          <stop stopColor="#fff" />
          <stop offset=".24" stopColor="#ffffff" stopOpacity=".78" />
          <stop offset=".58" stopColor="#c9abff" stopOpacity=".42" />
          <stop offset="1" stopColor="#8a55ee" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={n('mist')}>
          <stop stopColor="#bb91ff" stopOpacity=".48" />
          <stop offset="1" stopColor="#abbcfe" stopOpacity="0" />
        </radialGradient>
        <path
          id={n('glint')}
          d="M0-1C.12-.27.21-.12.9 0 .21.12.12.27 0 1-.12.27-.21.12-.9 0-.21-.12-.12-.27 0-1Z"
        />
      </defs>
      <ellipse
        cx="175"
        cy="102"
        rx="174"
        ry="58"
        fill={paint('mist')}
        transform="rotate(-15 175 102)"
      />
      <g fill="none" stroke={paint('fine')} strokeWidth=".7">
        {Array.from({ length: 11 }, (_, i) => (
          <path
            key={i}
            opacity={0.14 + i * 0.032}
            d={
              'M-35 ' +
              (149 - i * 4) +
              ' C71 ' +
              (21 + i * 7) +
              ' 126 ' +
              (181 - i * 3.4) +
              ' 204 ' +
              (148 - i * 4.6) +
              ' S292 ' +
              (4 + i * 5) +
              ' 384 ' +
              (5 + i * 4)
            }
          />
        ))}
        {Array.from({ length: 7 }, (_, i) => (
          <path
            key={'a' + i}
            opacity={0.18 + i * 0.05}
            d={
              'M-20 ' +
              (211 - i * 6) +
              ' C77 ' +
              (108 - i * 3) +
              ' 86 ' +
              (201 - i * 5) +
              ' 199 ' +
              (47 + i * 2) +
              ' S254 ' +
              (135 - i * 12) +
              ' 138 88 S100 ' +
              (197 - i * 6) +
              ' 360 51'
            }
          />
        ))}
      </g>
      <path
        fill={paint('violet')}
        d="M-16 192C40 126 99 159 179 69 262-24 300 64 183 88 82 109 63 41 25 116 55 57 107 107 183 85 286 55 268-12 183 71 101 168 42 128-16 192"
      />
      <path
        fill="none"
        stroke="#fff"
        strokeWidth="1.2"
        d="M-16 192C40 126 99 159 179 69 262-24 300 64 183 88 82 109 63 41 25 116"
      />
      <path
        fill={paint('violet')}
        d="M-10 112 C117 22 140 150 223 100S281 10 375 45C280 13 300 64 226 104S117 29-10 112"
      />
      <path
        fill="none"
        stroke="white"
        strokeWidth="1.35"
        d="M-10 111 C117 20 140 149 223 99S281 9 375 44"
      />
      <path
        d="M12 72C60 112 111 148 205 106 S320 51 349 85 M16 157 Q102 165 217 89T357 83"
        stroke={paint('fine')}
        fill="none"
        strokeWidth=".85"
        opacity=".67"
      />
      {Array.from({ length: 87 }, (_, i) => (
        <circle
          key={i}
          cx={(i * 43.7) % 320}
          cy={112 + Math.sin(i * 1.93) * 44 - i * 0.35 + Math.cos(i * 13) * 15}
          fill={i % 3 ? 'white' : '#925aff'}
          r={0.48 + ((i * 2.21) % 1.05)}
          opacity={0.38 + ((i * 0.207) % 0.54)}
        />
      ))}
      {sparks.map(([x, y, r], j) => (
        <g key={j} transform={'translate(' + x + ' ' + y + ')'}>
          <circle r={r * 2.6} fill={paint('glow')} />
          <use
            href={'#' + n('glint')}
            transform={'scale(' + r * 0.92 + ' ' + r * 1.19 + ')'}
            fill={j % 4 === 1 ? '#fff' : '#8150f8'}
          />
          {r > 6 && (
            <use href={'#' + n('glint')} transform={'scale(' + r * 0.42 + ')'} fill="white" />
          )}
        </g>
      ))}
    </svg>
  );
}
