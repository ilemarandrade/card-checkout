import type { Preview, StoryFn } from '@storybook/react-vite';

import '../src/shared/design-system/theme.css';

const preview: Preview = {
  decorators: [
    (Story: StoryFn) => (
      <div className="tablet:p-6 min-h-screen p-4">
        <Story />
      </div>
    ),
  ],
  parameters: {
    layout: 'fullscreen',
    viewport: {
      viewports: {
        iphoneSe: {
          name: 'iPhone SE 375×667',
          styles: { width: '375px', height: '667px' },
        },
        minimo: {
          name: 'Mínimo 320×568',
          styles: { width: '320px', height: '568px' },
        },
      },
      defaultViewport: 'iphoneSe',
    },
  },
};

export default preview;
