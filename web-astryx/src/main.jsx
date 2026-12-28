import { createRoot } from 'react-dom/client';
import { InternationalizationProvider } from '@astryxdesign/core/i18n';
import tr from '@astryxdesign/core/locales/tr-TR.generated.js';
import { LayerProvider } from '@astryxdesign/core/Layer';
import { Theme } from '@astryxdesign/core/theme';
import { App } from './screens.jsx';
import { minikti } from './theme.js';

createRoot(document.getElementById('root')).render(
  <InternationalizationProvider locale="tr-TR" messages={{ 'tr-TR': tr }}>
    <Theme theme={minikti} mode="light">
      <LayerProvider toast={{ position: 'topEnd' }}><App /></LayerProvider>
    </Theme>
  </InternationalizationProvider>,
);
