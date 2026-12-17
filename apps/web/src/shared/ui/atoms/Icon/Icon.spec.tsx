import { composeStories } from '@storybook/react';
import { render } from '@testing-library/react';

import * as stories from './Icon.stories';

const { Default, Large, All, InheritsColor } = composeStories(stories);

describe('Icon', () => {
  it('is hidden from assistive technology', () => {
    const { container } = render(<Default />);
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it('is 20 px by default and 32 px when large', () => {
    const { container } = render(
      <>
        <Default />
        <Large />
      </>,
    );
    const [md, lg] = Array.from(container.querySelectorAll('svg'));
    expect(md).toHaveClass('size-5');
    expect(lg).toHaveClass('size-8');
  });

  it('draws every icon name and inherits currentColor', () => {
    const { container } = render(<All />);
    const svgs = Array.from(container.querySelectorAll('svg'));
    expect(svgs).toHaveLength(14);
    const names = new Set(svgs.map((s) => s.getAttribute('data-icon')));
    expect(names).toEqual(new Set(['close', 'check', 'error', 'clock', 'truck', 'lock', 'alert']));
    svgs.forEach((s) => {
      expect(s).toHaveClass('stroke-current');
      expect(s.innerHTML).not.toBe('');
    });
  });

  it('takes the color of its parent', () => {
    const { container } = render(<InheritsColor />);
    expect(container.firstElementChild).toHaveClass('text-danger-500');
  });
});
