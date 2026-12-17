import { composeStories } from '@storybook/react';
import { render, screen } from '@testing-library/react';

import * as stories from './CardBrandLogo.stories';

const { Visa, Mastercard, Unknown } = composeStories(stories);

describe('CardBrandLogo', () => {
  it('VISA is an image named VISA', () => {
    render(<Visa />);
    expect(screen.getByRole('img', { name: 'VISA' })).toBeInTheDocument();
  });

  it('Mastercard is an image named Mastercard', () => {
    render(<Mastercard />);
    expect(screen.getByRole('img', { name: 'Mastercard' })).toBeInTheDocument();
  });

  it('UNKNOWN renders nothing', () => {
    const { container } = render(<Unknown />);
    expect(container).toBeEmptyDOMElement();
  });
});
