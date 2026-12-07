import styles from "./auth.module.css";

// AUTH-001: the animated background of Login and Signup, a commit graph.
// Everything is fixed (nothing random), so the server and the browser draw
// the same thing and nothing changes during hydration.

const LANES = [70, 160, 250, 340, 430, 520, 610, 700];
const LANE_COLORS = ["#3fb950", "#58a6ff", "#a371f7", "#3fb950", "#58a6ff", "#a371f7", "#3fb950", "#58a6ff"];

// Forks and merges: [from lane, to lane, y where the curve starts].
const CURVES = [
  [0, 1, 760], [1, 2, 560], [2, 1, 300], [3, 4, 680], [4, 5, 420],
  [5, 4, 180], [6, 5, 620], [6, 7, 360], [3, 2, 120], [7, 6, 800],
];

// Commits travelling up: [lane, seconds, delay].
const COMMITS = [
  [0, 18, 0], [1, 22, -6], [2, 16, -3], [3, 20, -11], [4, 17, -8],
  [5, 24, -2], [6, 19, -14], [7, 21, -5], [1, 18, -12], [4, 23, -17], [6, 16, -9],
];

const curve = (a, b, y) => {
  const x1 = LANES[a];
  const x2 = LANES[b];
  return `M${x1} ${y} C${x1} ${y - 50} ${x2} ${y - 40} ${x2} ${y - 90}`;
};

export default function CommitGraph() {
  return (
    <div className={styles.backdrop} aria-hidden="true">
      <svg viewBox="0 0 900 900" preserveAspectRatio="xMinYMid slice" fill="none">
        {LANES.map((x, i) => (
          <g key={x}>
            <line x1={x} y1="0" x2={x} y2="900" stroke="#30363d" strokeWidth="1" />
            <line
              x1={x}
              y1="0"
              x2={x}
              y2="900"
              stroke={LANE_COLORS[i]}
              strokeOpacity="0.35"
              strokeWidth="1.5"
              className={styles.lane}
              style={{ animationDuration: `${5 + (i % 4)}s` }}
            />
          </g>
        ))}
        {CURVES.map(([a, b, y]) => (
          <g key={`${a}-${b}-${y}`}>
            <path d={curve(a, b, y)} stroke={LANE_COLORS[a]} strokeOpacity="0.45" strokeWidth="1.5" />
            <circle cx={LANES[a]} cy={y} r="4" fill="#0d1117" stroke={LANE_COLORS[a]} strokeOpacity="0.7" strokeWidth="1.5" />
            <circle cx={LANES[b]} cy={y - 90} r="4" fill="#0d1117" stroke={LANE_COLORS[b]} strokeOpacity="0.7" strokeWidth="1.5" />
          </g>
        ))}
        {COMMITS.map(([lane, seconds, delay], i) => (
          <circle
            key={i}
            cx={LANES[lane]}
            cy="0"
            r="5"
            fill={LANE_COLORS[lane]}
            className={styles.commit}
            style={{ animationDuration: `${seconds}s`, animationDelay: `${delay}s`, filter: `drop-shadow(0 0 6px ${LANE_COLORS[lane]})` }}
          />
        ))}
      </svg>
      <div className={styles.shade} />
    </div>
  );
}
