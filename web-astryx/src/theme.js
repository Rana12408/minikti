// Minikti'nin Astryx teması: keten, krem kâğıt, petrol yeşili, el yazısı başlık.
import { defineTheme } from '@astryxdesign/core/theme';

const both = (c) => [c, c];
const PET = '#1f4a54', INK = '#2a241d', SEC = '#5f5446';

export const minikti = defineTheme({
  name: 'minikti',
  typography: { scale: { base: 16, ratio: 1.2 }, body: { family: 'Instrument Sans', fallbacks: 'system-ui, sans-serif' }, heading: { family: 'Instrument Sans', fallbacks: 'system-ui, sans-serif' } },
  radius: { base: 6, multiplier: 1.3 },
  tokens: {
    '--color-accent': both(PET), '--color-on-accent': both('#ffffff'), '--color-accent-muted': both('#1f4a541f'),
    '--color-text-accent': both(PET), '--color-icon-accent': both(PET),
    '--color-background-body': both('#fcf4e6'), '--color-background-surface': both('#fcf4e6'),
    '--color-background-card': both('#fffdf8'), '--color-background-popover': both('#fffaf0'), '--color-background-muted': both('#f1e4cf'),
    '--color-neutral': both('#6b4d1f1a'),
    '--color-text-primary': both(INK), '--color-text-secondary': both(SEC), '--color-icon-primary': both(INK), '--color-icon-secondary': both(SEC),
    '--color-border': both('#2a241d1f'), '--color-border-emphasized': both('#2a241d3d'), '--color-border-control': both('#8a7a63'),
    '--color-error': both('#9c2f1f'), '--color-text-error': both('#9c2f1f'),
    '--size-element-sm': '36px', '--size-element-md': '46px', '--size-element-lg': '54px',
  },
  components: {
    heading: { 'type:display-1': { fontFamily: 'Comforter, cursive', fontSize: '84px', lineHeight: '0.95', fontWeight: '400', color: PET }, 'type:display-2': { fontFamily: 'Comforter, cursive', fontSize: '46px', lineHeight: '1', fontWeight: '400', color: PET } },
    button: { base: { fontWeight: '600' }, 'variant:secondary': { backgroundColor: '#f1e4cf' } },
  },
});
