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
});
