// The app's icons: the test runner page's own drawings
// (test-runner/public/index.html), so a suite wears the same icon in both
// places, plus the few only a phone app needs (the gear is Lucide's). All are 24 by 24, drawn with
// lines in the colour they are given; play is the one filled shape.

// Remembers each icon's finished text, and draws it.
import { memo } from "react";
import Svg, { Path, SvgXml } from "react-native-svg";

// The shapes, by name.
const SHAPES = {
  start: '<path d="M7 4.5v15l12.5-7.5z"/>',
  gear: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  eye: '<path d="M2.1 12.3a1 1 0 0 1 0-.6 10.75 10.75 0 0 1 19.8 0 1 1 0 0 1 0 .6 10.75 10.75 0 0 1-19.8 0"/><circle cx="12" cy="12" r="3"/>',
  hidden:
    '<path d="M2.1 12.3a1 1 0 0 1 0-.6 10.75 10.75 0 0 1 19.8 0 1 1 0 0 1 0 .6 10.75 10.75 0 0 1-19.8 0"/><circle cx="12" cy="12" r="3"/><path d="M4 3.5l16 17"/>',
  play: '<path d="M8 5.5v13l11-6.5z"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  flask:
    '<path d="M9.5 3h5M10 3v6.2L4.8 18a2 2 0 0 0 1.7 3h11a2 2 0 0 0 1.7-3L14 9.2V3"/><path d="M7.5 15.5h9"/>',
  refresh: '<path d="M20 12a8 8 0 1 1-2.3-5.7"/><path d="M20 4v4.5h-4.5"/>',
  split:
    '<path d="M12 3v7M12 10c-3 0-5 2-5 5v3M12 10c3 0 5 2 5 5v3"/><circle cx="7" cy="20" r="1.5"/><circle cx="17" cy="20" r="1.5"/><circle cx="12" cy="3" r="1.5"/>',
  file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
  layout:
    '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M3 9.5h18M9.5 9.5V20"/>',
  phone:
    '<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M11 18h2"/>',
  python:
    '<path d="M12 3H9.5A2.5 2.5 0 0 0 7 5.5V8h5v1.5H5.5A2.5 2.5 0 0 0 3 12v2.5A2.5 2.5 0 0 0 5.5 17H7v-2.5A2.5 2.5 0 0 1 9.5 12h5A2.5 2.5 0 0 0 17 9.5v-4A2.5 2.5 0 0 0 14.5 3z"/><path d="M12 21h2.5a2.5 2.5 0 0 0 2.5-2.5V16h-5v-1.5h6.5A2.5 2.5 0 0 0 21 12V9.5A2.5 2.5 0 0 0 18.5 7H17v2.5a2.5 2.5 0 0 1-2.5 2.5h-5A2.5 2.5 0 0 0 7 14.5v4A2.5 2.5 0 0 0 9.5 21z"/><path d="M10 5.5h.01M14 18.5h.01"/>',
  cpu: '<rect x="6" y="6" width="12" height="12" rx="2"/><rect x="9.5" y="9.5" width="5" height="5"/><path d="M9 2.5v3.5M15 2.5v3.5M9 18v3.5M15 18v3.5M2.5 9h3.5M2.5 15h3.5M18 9h3.5M18 15h3.5"/>',
  gauge:
    '<path d="M4 15.5a8.5 8.5 0 1 1 16 0"/><path d="M12 15.5 16.5 9"/><circle cx="12" cy="15.5" r="1.5"/>',
  image:
    '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="10" r="1.8"/><path d="m20 15.5-4.5-4.5-7 7"/>',
  box: '<path d="M12 3 4 7.5v9L12 21l8-4.5v-9z"/><path d="M4 7.5 12 12l8-4.5M12 12v9"/>',
  bank: '<path d="M3 9.5 12 4l9 5.5H3zM5 9.5v8M9.5 9.5v8M14.5 9.5v8M19 9.5v8M3 20h18"/>',
  server:
    '<rect x="3.5" y="4" width="17" height="6.5" rx="2"/><rect x="3.5" y="13.5" width="17" height="6.5" rx="2"/><path d="M7 7.25h.01M7 16.75h.01"/>',
  bug: '<path d="M9 8V6a3 3 0 0 1 6 0v2"/><rect x="7" y="8" width="10" height="11" rx="5"/><path d="M12 8v11M3.5 12H7M17 12h3.5M4.5 18l3-2M19.5 18l-3-2M4.5 7l3 2M19.5 7l-3 2"/>',
  globe:
    '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c3 3.2 3 13.8 0 17M12 3.5c-3 3.2-3 13.8 0 17"/>',
  grid: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
  list: '<path d="M8 6.5h12M8 12h12M8 17.5h12M4 6.5h.01M4 12h.01M4 17.5h.01"/>',
  users:
    '<circle cx="9.5" cy="8" r="3.5"/><path d="M3 20a6.5 6.5 0 0 1 13 0M16 5a3.5 3.5 0 0 1 0 6.5M21 20a6.5 6.5 0 0 0-4-6"/>',
  search: '<circle cx="10.5" cy="10.5" r="6"/><path d="m15.5 15.5 4.5 4.5"/>',
  chevron: '<path d="m8 10 4 4 4-4"/>',
  external:
    '<path d="M14 4h6v6M20 4l-9 9M18 13.5V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4.5"/>',
  back: '<path d="M10 6 4 12l6 6M4 12h16"/>',
  layers:
    '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5M3 17.5l9 5 9-5"/>',
  target:
    '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/>',
  shield:
    '<path d="M12 3 5 6v5.5c0 4.6 3 7.8 7 9.5 4-1.7 7-4.9 7-9.5V6z"/><path d="m9 12 2 2 4-4"/>',
  alert: '<path d="M12 4 2.8 19.5h18.4z"/><path d="M12 10v4M12 17h.01"/>',
  key: '<circle cx="8" cy="14" r="4"/><path d="m11 11 9-9M15.5 6.5 18 9M13 9l2.5 2.5"/>',
  right: '<path d="m10 7 5 5-5 5"/>',
  branch:
    '<circle cx="7" cy="5.5" r="2"/><circle cx="7" cy="18.5" r="2"/><circle cx="17" cy="8.5" r="2"/><path d="M7 7.5v9M17 10.5c0 3.5-5 3-9 5"/>',
  theme: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>',
  out: '<path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M15 8l4 4-4 4M19 12H9.5"/>',
  sliders:
    '<path d="M4 8h9M19 8h1M4 16h1M11 16h9"/><circle cx="16" cy="8" r="2.5"/><circle cx="8" cy="16" r="2.5"/>',
  terminal:
    '<rect x="3" y="4.5" width="18" height="15" rx="2.5"/><path d="m7 10 2.5 2.5L7 15M12.5 15H17"/>',
  stop: '<rect x="6.5" y="6.5" width="11" height="11" rx="2"/>',
  down: '<path d="M12 5v12M7 12.5l5 5 5-5"/>',
  update:
    '<circle cx="12" cy="12" r="9.5"/><path d="m8 12 4-4 4 4M12 16.5V8"/>',
  trash:
    '<path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12M10.5 10.5v5.5M13.5 10.5v5.5"/>',
  person:
    '<circle cx="12" cy="8" r="3.75"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/>',
};

export type IconName = keyof typeof SHAPES;

// One icon, in a size and a colour. Screen readers skip it: the words beside
// it say the same.
export const Icon = memo(function Icon({
  name,
  color,
  size = 20,
  weight = 1.75,
}: {
  name: IconName;
  color: string;
  size?: number;
  weight?: number;
}) {
  const paint =
    name === "play"
      ? `fill="${color}"`
      : `fill="none" stroke="${color}" stroke-width="${weight}" stroke-linecap="round" stroke-linejoin="round"`;
  return (
    <SvgXml
      width={size}
      height={size}
      xml={`<svg viewBox="0 0 24 24" ${paint}>${SHAPES[name]}</svg>`}
    />
  );
});

// Asaf's TR logo, the same drawing as the runner's page.
export function Logo({ color, width = 31 }: { color: string; width?: number }) {
  return (
    <Svg width={width} height={(width * 546) / 889} viewBox="0 0 889 546">
      <Path
        fill={color}
        d="M93 0H778L889 139 764 339H556L617 390H768L888 546H576L426 416V224H679L746 133H365V444L224 546V133H0Z"
      />
    </Svg>
  );
}
