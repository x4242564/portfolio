# Amari Booth Portfolio Design System

## Design principles

1. **Human before polished.** Hand-drawn type and illustration carry personality; structured spacing and generous line height keep content usable.
2. **Monochrome with purpose.** Hierarchy comes from value, scale, shape, and space rather than decorative color.
3. **Bold silhouette, quiet detail.** Large headings and organic artwork lead; controls and supporting copy remain restrained.
4. **Accessible by default.** Body text uses generous sizing and line height, keyboard focus is visible, targets are at least 44px, and motion respects reduced-motion preferences.

## Color

| Role | Token | Value | Use |
| --- | --- | --- | --- |
| Ink / primary | `--color-ink` | `#FFFFFF` | Headings, primary text, strong borders |
| Canvas / secondary | `--color-canvas` | `#0C0C0C` | Page background |
| Surface / accent | `--color-surface` | `#1F1F1F` | Cards, image frames, organic panels |
| Raised surface | `--color-surface-raised` | `#292929` | Hover and selected surfaces |
| Muted | `--color-muted` | `#545454` | Inactive category labels |
| Design board | `--color-board` | `#525252` | Design-system presentation only |
| Field | `--color-field` | `#D9D9D9` | Text input fills (dark text on top) |

Use semantic aliases (`--color-bg-page`, `--color-text-primary`, etc.) in product code. White on canvas is the default text pairing. Secondary text is reserved for metadata; muted text must not carry essential information.

## Typography

- **Universal typeface:** Just Me Again Down Here Regular. Use for headings, navigation, paragraphs, project descriptions, captions, email, and controls.
- **Scale:** all paragraph and body text is 20px; supporting `xs` and `sm` sizes are reserved for non-paragraph metadata. Display text uses the fluid `display-ui`, `title-sm`, `title-md`, and `title-lg` tokens.
- Body copy uses `--leading-body` (1.6). Display type uses `--leading-tight` or `--leading-heading`.
- Keep long-form text at 18px or larger with `--leading-body` to preserve readability.

## Spacing and layout

The system uses a 4px base with named steps from `--space-1` (4px) to `--space-40` (160px). Prefer:

- 8–12px for icon and inline gaps
- 16–24px inside compact controls
- 32–48px inside cards
- 64–96px between related sections
- 128–160px between major narrative sections

Content is fluid up to `--content-max` (1440px); prose is limited to `--content-reading` (1000px). Two-column layouts stack below 760px.

## Shape, borders, and elevation

- `radius-sm` for utility controls, `radius-md` for small cards, `radius-lg` for project frames, `radius-xl` for showcase cards, `radius-panel` for large form panels, and `radius-pill` for portraits/tabs.
- Use 1px subtle dividers, 2px default control borders, 3px emphasis borders, and `border-frame` only for artwork/project image framing.
- Prefer illustrated SVG containers over shadows. Use `shadow-md` only when an interactive surface must visibly lift.

## Interaction

- Default transitions use 200ms and `--ease-standard`.
- Hover: raise a surface one value step and translate at most 4px.
- Focus: retain a visible 3px white focus ring; never rely on color alone.
- Active category: white label. Inactive category: muted label.
- Minimum pointer target: 44 × 44px.

## Core component patterns

- **Primary navigation:** three equal-width text actions (home, my work, contact me) between vertical strokes. The nav is the same whether or not you're logged in; account actions live in the footer.
- **Work tabs:** three flexible organic surfaces; active text is white, inactive text is muted.
- **About bubbles (home):** the two paragraphs are sized to fill their speech bubbles: `useFitAboutText` in `src/App.tsx` picks the largest font size (18px to 48px) at which both fit inside the bubble padding, and gives both the same size. It refits when the bubbles resize and once the font loads.
- **Work showcase (home):** three equal `radius-xl` boxes, each a link to its category, showing a slideshow of that category's work images cropped to fill (`object-fit: cover`). Each slide shows for 3.25s and crossfades with `--duration-slow`; the boxes start about 1.1s apart so they don't change together. While shown, a slide pans 20% of the box through the middle of the image, at the same speed for every image: downward for portrait images, rightward for landscape and square ones, zooming in slightly when cropping leaves less room than that. Pointing at or focusing a box pauses it. With reduced motion, each box shows its first image and nothing moves. Images are decorative (`alt=""`), since the label under each box names the link.
- **Project card:** artwork and details in two columns; image uses the heavy charcoal frame. Stack on mobile.
- **Gallery:** responsive wrapping flex layout that preserves original artwork aspect ratios.
- **Footer/contact:** organic background artwork, direct email link, social icon, and a right-aligned credit block spanning the last two columns: the monogram mark (an always-white copy of the favicon), the copyright line in secondary text, and a log in link. While logged in, the log in link is replaced in the same spot by a "hi, *name*" greeting, styled like the footer links and linking to the dashboard, on its own line above a "log out" button styled like the footer links.
- **Login form:** labels and inputs in a two-column grid on a swirl-textured panel, with a pill submit button below. Stacks to one column on mobile. Errors appear as secondary-color text between the panel and the button; while a request is pending the button reads "logging in…" in the disabled text color.
- **Dashboard:** the login hero (spiral background, large title) greeting "welcome back, *name*", then a centered "your work" section: a one-line summary in secondary text and a wrapping row of category cards. Each card is a link on a dark `radius-xl` surface with the published count at title size, the category label, and a secondary-text hidden count when there is one; hover lifts it like the showcase cards.
- **Dashboard images section:** below the work cards, an "images" heading, one line of secondary text explaining the daily cleanup, a pill "remove unused images" button ("checking…" while running), and the result as a status line.
- **Manage Work and the editor:** the same hero as the dashboard. Pill buttons (`new piece`, `manage work`, `save changes`) match the login button. Manage Work groups pieces by category; each piece is a dark `radius-lg` row with a small cropped thumbnail, its title, a secondary-text status line (published or hidden, purpose, order), and underlined edit and delete actions. The editor uses the login form's pattern: labels and light fields in a two-column grid on a dark `radius-panel` panel, stacking to one column on mobile, with any API error below it. The image field is a preview above a light pill "upload image" / "replace image" button (a label for a visually hidden file input, which carries the focus ring) and the stored path or format hint in secondary text. Tools are a tag input: tags are light pills (the field fill) with a 44px × remove button, above a text box and a short hint. Links are rows of a type dropdown (GitHub, Website, Devpost, Instagram, Other), a URL box that takes the rest of the row, and an underlined remove button; an Other link adds an optional name box on its own line, and an underlined "+ add a link" sits below. On phones the dropdown and remove share the first line and the URL goes underneath. On public project cards every link is an icon in the order added: the type's own icon, or `link-icon.svg` for Other, named by its label or type for screen readers.

## Usage rule

New UI must consume semantic tokens from `src/design-system.css`. Add a token only when an existing semantic role cannot express the requirement; do not introduce isolated hex colors, arbitrary spacing, or one-off radii.
