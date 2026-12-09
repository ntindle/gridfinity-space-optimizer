import React from "react";
import { LogoMark } from "@/components/icons";

const LINKS = [
  { label: "GitHub", href: "https://github.com/ntindle/gridfinity-space-optimizer" },
  { label: "Donate", href: "https://github.com/sponsors/ntindle" },
  {
    label: "License",
    href: "https://github.com/ntindle/gridfinity-space-optimizer/blob/main/LICENSE",
  },
];

const GUIDES = [
  { label: "Baseplate generator", href: "/gridfinity-baseplate-generator/" },
  { label: "Bin generator", href: "/gridfinity-bin-generator/" },
  { label: "Drawer organizer", href: "/gridfinity-drawer-organizer/" },
  { label: "IKEA ALEX", href: "/ikea-alex-gridfinity/" },
  { label: "Husky tool chest", href: "/husky-tool-chest-gridfinity/" },
  { label: "Labels", href: "/gridfinity-labels/" },
  { label: "Foam inserts", href: "/gridfinity-foam-inserts/" },
  { label: "Laser-cut bins", href: "/laser-cut-gridfinity-bins/" },
];

const TRUST_LINKS = [
  { label: "About", href: "/about/" },
  { label: "Privacy", href: "/privacy/" },
  { label: "Contact", href: "/contact/" },
];

const linkClass =
  "rounded-sm underline decoration-transparent underline-offset-4 transition-colors duration-150 hover:text-foreground hover:decoration-current focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring";

const inlineLinkClass =
  "rounded-sm font-medium text-foreground underline decoration-foreground/30 underline-offset-4 transition-colors duration-150 hover:decoration-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring";

const Footer = () => {
  return (
    <footer className="border-t border-border/70 pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto flex w-full max-w-[1320px] flex-col gap-4 px-4 pt-8 text-[13px] text-muted-foreground sm:px-6">
        <nav aria-label="Guides" className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <span className="font-medium text-foreground">Guides</span>
          {GUIDES.map((guide) => (
            <a key={guide.href} href={guide.href} className={linkClass}>
              {guide.label}
            </a>
          ))}
        </nav>
      </div>
      <div className="mx-auto flex w-full max-w-[1320px] flex-col gap-4 px-4 py-8 text-[13px] text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p className="flex items-center gap-2">
          <LogoMark className="size-4 text-foreground" />
          <span>
            © {new Date().getFullYear()} Gridfinity Layout · Open source under
            MIT · Made by{" "}
            <a
              href="https://ntindle.com"
              target="_blank"
              rel="author noreferrer"
              className={inlineLinkClass}
            >
              Nick Tindle
            </a>
          </span>
        </p>
        <nav aria-label="Footer">
          <ul className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {TRUST_LINKS.map((link) => (
              <li key={link.label}>
                <a href={link.href} className={linkClass}>
                  {link.label}
                </a>
              </li>
            ))}
            {LINKS.map((link) => (
              <li key={link.label}>
                <a
                  href={link.href}
                  target="_blank"
                  rel="noreferrer"
                  className={linkClass}
                >
                  {link.label}
                </a>
              </li>
            ))}
            <li>
              <a href="#accessibility" className={linkClass}>
                Accessibility statement
              </a>
            </li>
          </ul>
        </nav>
      </div>
    </footer>
  );
};

export default Footer;
