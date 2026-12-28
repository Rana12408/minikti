import { Icon } from '@astryxdesign/core/Icon';

const make = (d, fill) => (props) => (
  <svg viewBox="0 0 24 24" fill={fill ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}><path d={d} /></svg>
);
const paths = {
  menu: make('M4 7h16M4 12h16M4 17h10'),
  grid: make('M5 4.5h4.5v5H5zM14.500 4.500H19v5h-4.500zM5 14.500h4.500v5H5zM14.500 14.500H19v5h-4.500z'),
  back: make('M15 5l-7 7 7 7'), next: make('M9 5l7 7-7 7'), close: make('M6 6l12 12M18 6L6 18'),
  plus: make('M12 5v14M5 12h14'), check: make('M5 12.5l4.5 4.5L19 7.5'),
  camera: make('M4 8.500h3.500L9 6h6l1.500 2.500H20v10.500H4zM15.300 13.500a3.300 3.300 0 1 1-6.600 0a3.300 3.300 0 1 1 6.600 0'),
  play: make('M8 5.500v13l10.500-6.500z', true), pause: make('M8.500 5.500v13M15.500 5.500v13'),
  tune: make('M4 8h9M19 8h1M4 16h1M11 16h9M18.500 8a2.800 2.800 0 1 1-5.600 0a2.800 2.800 0 1 1 5.600 0M10.600 16a2.800 2.800 0 1 1-5.600 0a2.800 2.800 0 1 1 5.600 0'),
  download: make('M12 4v11M7.500 11l4.500 4.500L16.500 11M5 20h14'),
  send: make('M20.500 3.500L10.500 13.500M20.500 3.500l-6.500 17-3.500-7-7-3.500z'),
  star: make('M12 4l2.300 5.100 5.500.600-4.100 3.700 1.200 5.500L12 16.100l-4.900 2.800 1.200-5.500L4.200 9.700l5.500-.600z'),
  photos: make('M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.500 9h.01'),
};
export const icon = (name, size) => <Icon icon={paths[name]} size={size} color="inherit" />;
