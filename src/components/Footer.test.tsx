/**
 * @vitest-environment jsdom
 */
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import Footer from '@/components/Footer';

describe('Footer', () => {
  it('credits the author with a link to his site', () => {
    render(<Footer />);
    const link = screen.getByRole('link', { name: 'Nick Tindle' });
    expect(link).toHaveAttribute('href', 'https://ntindle.com');
    expect(link.getAttribute('rel')?.split(' ')).toContain('author');
  });

  it('links the eight content guides in the same tab', () => {
    render(<Footer />);
    const guides = [
      ['Baseplate generator', '/gridfinity-baseplate-generator/'],
      ['Bin generator', '/gridfinity-bin-generator/'],
      ['Drawer organizer', '/gridfinity-drawer-organizer/'],
      ['IKEA ALEX', '/ikea-alex-gridfinity/'],
      ['Husky tool chest', '/husky-tool-chest-gridfinity/'],
      ['Labels', '/gridfinity-labels/'],
      ['Foam inserts', '/gridfinity-foam-inserts/'],
      ['Laser-cut bins', '/laser-cut-gridfinity-bins/'],
    ] as const;
    for (const [name, href] of guides) {
      const link = screen.getByRole('link', { name });
      expect(link).toHaveAttribute('href', href);
      expect(link).not.toHaveAttribute('target');
    }
  });
  it('links about, privacy, and contact in the same tab', () => {
    render(<Footer />);
    const trust = [
      ['About', '/about/'],
      ['Privacy', '/privacy/'],
      ['Contact', '/contact/'],
    ] as const;
    for (const [name, href] of trust) {
      const link = screen.getByRole('link', { name });
      expect(link).toHaveAttribute('href', href);
      expect(link).not.toHaveAttribute('target');
    }
  });
});
