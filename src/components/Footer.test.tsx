/**
 * @vitest-environment jsdom
 */
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import Footer from '@/components/Footer';
import { GUIDES } from '@/components/guides';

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

  it('mirrors the guide links in the static noscript nav in index.html', () => {
    const html = readFileSync(join(process.cwd(), 'index.html'), 'utf8');
    const noscript = html.match(/<noscript>([\s\S]*?)<\/noscript>/);
    expect(noscript).not.toBeNull();
    const links = [...(noscript?.[1] ?? '').matchAll(/<a href="([^"]+)">([^<]+)<\/a>/g)].map(
      (match) => ({ href: match[1], label: match[2] }),
    );
    expect(links).toEqual(GUIDES.map(({ href, label }) => ({ href, label })));
  });
});
