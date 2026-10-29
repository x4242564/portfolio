export type WorkLinks = {
  website?: string
  devpost?: string
  github?: string
}

type ProgrammingWorkInput = {
  title: string
  image: string
  description: string
  tools: string[]
  links?: WorkLinks
}

type VisualWorkInput = {
  title: string
  image: string
  description: string
  tools: string[]
  alt: string
}

export class ProgrammingWorkItem {
  readonly title: string
  readonly image: string
  readonly description: string
  readonly tools: string[]
  readonly links: WorkLinks

  constructor({ title, image, description, tools, links = {} }: ProgrammingWorkInput) {
    this.title = title
    this.image = image
    this.description = description
    this.tools = tools
    this.links = links
  }
}

export abstract class VisualWorkItem {
  readonly title: string
  readonly image: string
  readonly description: string
  readonly tools: string[]
  readonly alt: string

  protected constructor({ title, image, description, tools, alt }: VisualWorkInput) {
    this.title = title
    this.image = image
    this.description = description
    this.tools = tools
    this.alt = alt
  }
}

export class DesignWorkItem extends VisualWorkItem {
  constructor(input: VisualWorkInput) {
    super(input)
  }
}

export class IllustrationWorkItem extends VisualWorkItem {
  constructor(input: VisualWorkInput) {
    super(input)
  }
}

export const programmingWork = [
  new ProgrammingWorkItem({
    title: "AVision — Hacklanta '26, Social Good",
    image: 'avision-program.png',
    description:
      'AVision lets anyone in Atlanta photograph an accessibility problem and post it as a public ticket. AI drafts the report and routes it to the right owner, while privacy protections blur faces, remove license plates, and strip location data. Community votes track each issue on a live map until it is resolved.',
    tools: ['React 19', 'Vite', 'Tailwind', 'Leaflet', 'FastAPI', 'Supabase', 'Claude', 'Auth0'],
  }),
  new ProgrammingWorkItem({
    title: 'DIY Calculator',
    image: 'calculator-program.png',
    description:
      'A desktop calculator built on a math interpreter written from scratch in Python, without eval. A lexer, recursive-descent parser, and interpreter handle PEMDAS, parentheses, unary operators, saved answers, and a color-coded live execution log.',
    tools: ['Python', 'CustomTkinter', 'unittest', 'GitHub Actions'],
  }),
  new ProgrammingWorkItem({
    title: 'Employee Management System',
    image: 'ems-program.png',
    description:
      'A Java and MySQL console application for managing employee records, payroll, role-based access, salary updates, pay reports, and normalized personnel data. Parameterized JDBC queries and environment-based connection settings keep access secure.',
    tools: ['Java', 'MySQL', 'JDBC'],
  }),
]

export const designWork = [
  new DesignWorkItem({
    title: 'ColorStack PrizePicks Flyer',
    image: 'prizepicks-flyer.png',
    alt: 'ColorStack PrizePicks event flyer',
    description: 'A high-energy event flyer balancing sponsor branding, event details, and a scannable registration call to action.',
    tools: ['Graphic design', 'Layout', 'Typography'],
  }),
  new DesignWorkItem({
    title: 'Personal Monogram',
    image: '42phone-wallpaper.png',
    alt: 'Amari Booth monogram',
    description: 'An expressive hand-drawn mark developed as a flexible signature for portfolio and personal-brand applications.',
    tools: ['Sketching', 'Vector design'],
  }),
  new DesignWorkItem({
    title: 'Garden Center Campaign',
    image: 'homedepot-flyer.png',
    alt: 'Home Depot garden center advertisement',
    description: 'A retail advertisement that organizes seasonal products, pricing, and promotional messaging into a bold modular layout.',
    tools: ['Graphic design', 'Photo composition'],
  }),
  new DesignWorkItem({
    title: 'ColorStack × NVIDIA',
    image: 'nvidia-flyer.png',
    alt: 'ColorStack NVIDIA event card',
    description: 'A compact event card designed for quick recognition, clear scheduling, and easy QR-based registration.',
    tools: ['Visual identity', 'Layout', 'Typography'],
  }),
]

export const illustrationWork = [
  new IllustrationWorkItem({
    title: 'Character Study',
    image: 'crona-illustration.png',
    alt: 'Purple-haired character study',
    description: 'A warm, close-cropped character moment focused on expressive gesture, layered silhouettes, and muted color.',
    tools: ['Digital illustration', 'Character design'],
  }),
  new IllustrationWorkItem({
    title: 'Portrait Studies',
    image: 'vampires-illustration.png',
    alt: 'Two monochrome character portraits',
    description: 'A pair of monochrome portraits exploring contrasting profiles, facial structure, texture, and value.',
    tools: ['Digital drawing', 'Value study'],
  }),
  new IllustrationWorkItem({
    title: 'Cell',
    image: 'cell-illustration.png',
    alt: 'Cell character illustration',
    description: 'A dramatic character rendering that contrasts a saturated foreground portrait with energetic line work behind it.',
    tools: ['Digital illustration', 'Color study'],
  }),
]
