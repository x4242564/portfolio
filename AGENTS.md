# amari-portfolio

Amari Booth's personal portfolio site: React + Vite + Tailwind CSS v4. Originally exported from Figma Make, now developed and hosted independently.

## Development

Toolchain versions are pinned in `.mise.toml` (Node 22, pnpm 10).

- `pnpm install`: install dependencies
- `pnpm dev`: start the Vite dev server on `$PORT` (default 8443) with hot reload
- `pnpm build`: production build into `dist/`
- `pnpm preview`: serve the production build locally
- `pnpm typecheck`: run TypeScript without emitting
- `pnpm format`: format with oxfmt

## Project Structure

- `index.html` - Vite HTML shell: page metadata, favicon, and the `#root` element that loads `src/main.tsx`
- `src/main.tsx` - React entrypoint; imports `src/index.css` and mounts `src/App.tsx` into `#root`
- `src/App.tsx` - Application component
- `src/data/work.ts` - Portfolio content (programming, design, and illustration work)
- `src/index.css` - Global CSS entrypoint: imports the design tokens and Tailwind, then the site styles
- `src/design-system.css` - Design tokens (color, type, spacing, shape, motion) as CSS custom properties
- `public/assets/` - Images referenced by the site as `/assets/<file>`
- `DESIGN_SYSTEM.md` - Design principles and component patterns the styles follow
- `vite.config.ts` - Vite configuration with React and Tailwind CSS v4 plugins plus the `@` alias for `src`

## Styling

This project uses **Tailwind CSS v4** through the `@tailwindcss/vite` plugin configured in `vite.config.ts`. `src/index.css` imports Tailwind with `@import 'tailwindcss';`. Put global CSS or Tailwind v4 theme customization in `src/index.css`. There is no Tailwind config file or PostCSS config.

Global font wiring belongs in `src/design-system.css`, which `src/index.css` imports first. Keep CSS `@import` statements first, then any `@font-face` rules and font-family defaults.

Tailwind emits utility classes in `@layer utilities`, and CSS outside any cascade layer overrides every layer regardless of specificity. Put global element styles, such as resets and defaults for `body`, headings, `button`, or `input`, inside `@layer base { ... }` so utility classes on those elements still apply. Tailwind's Preflight already applies `box-sizing: border-box`, removes default margins, and sets `font: inherit` on form controls, so do not repeat those rules.

Visual changes should be deliberate: the site's look is defined by the tokens in `src/design-system.css` and the rules in `DESIGN_SYSTEM.md`.
