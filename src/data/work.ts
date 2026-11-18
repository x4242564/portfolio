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

let assetFolder = "program-thumbnails/"

export const programmingWork = [
    new ProgrammingWorkItem({
        title: "AVision — Hacklanta '26, Social Good",
        image: assetFolder + 'avision-program.png',
        description:
            'AVision lets anyone in Atlanta photograph an accessibility problem and post it as a public ticket. AI drafts the report and routes it to the right owner, while privacy protections blur faces, remove license plates, and strip location data. Community votes track each issue on a live map until it is resolved.',
        tools: ['React 19', 'Vite', 'Tailwind', 'Leaflet', 'FastAPI', 'Supabase', 'Claude', 'Auth0'],
        links: {
            website : "https://atlantamamdani.photo/",
            devpost : "https://devpost.com/software/avision",
        }
    }),
    new ProgrammingWorkItem({
        title: 'DIY Calculator',
        image: assetFolder + 'calculator-program.png',
        description:
            'A desktop calculator built on a math interpreter written from scratch in Python, without eval. A lexer, recursive-descent parser, and interpreter handle PEMDAS, parentheses, unary operators, saved answers, and a color-coded live execution log.',
        tools: ['Python', 'CustomTkinter', 'unittest', 'GitHub Actions'],
        links: {
            github : "https://github.com/x4242564/DIY-Calculator"
        }
    }),
    new ProgrammingWorkItem({
        title: 'Employee Management System',
        image: assetFolder + 'ems-program.png',
        description:
            'A Java and MySQL console application for managing employee records, payroll, role-based access, salary updates, pay reports, and normalized personnel data. Parameterized JDBC queries and environment-based connection settings keep access secure.',
        tools: ['Java', 'MySQL', 'JDBC'],
        links: {
            github : "https://github.com/x4242564/Employee-Management-System"
        }
    }),
]

assetFolder = "designs/"

export const designWork = [
    new DesignWorkItem({
        title: 'ColorStack × NVIDIA',
        image: assetFolder + 'nvidia-flyer.png',
        alt: 'ColorStack NVIDIA Event Flyer',
        description: 'Made for ColorStack at Georgia State University',
        tools: ['Adobe Photoshop', 'Adobe Illustrator'],
    }),
    new DesignWorkItem({
        title: 'Tech League Hackathon',
        image: assetFolder + 'tech-league-hack-flyer.png',
        alt: 'Tech League Champion Round Hackathon Flyer',
        description: 'Made for ColorStack at Georgia State University',
        tools: ['Adobe Photoshop', 'Adobe Illustrator'],
    }),
    new DesignWorkItem({
        title: 'ColorStack PrizePicks Flyer',
        image: assetFolder + 'prizepicks-flyer.png',
        alt: 'ColorStack PrizePicks event flyer',
        description: 'Made for ColorStack at Georgia State University',
        tools: ['Adobe Photoshop', 'Adobe Illustrator'],
    }),
    new DesignWorkItem({
        title: '42 Monogram iPhone Wallpaper',
        image: assetFolder + '42phone-wallpaper.png',
        alt: '42 monogram',
        description: '',
        tools: ['Adobe Illustrator'],
    }),
    new DesignWorkItem({
        title: 'Home Depot Ad Flyer',
        image: assetFolder + 'homedepot-flyer.png',
        alt: 'Home Depot garden center advertisement',
        description: 'Made for Graphic Design course at the Academy for Advanced Studies',
        tools: ['Adobe Photoshop'],
    }),
]

assetFolder = "illustrations/"

export const illustrationWork = [
    new IllustrationWorkItem({
        title: 'Crona and Ragnarok',
        image: assetFolder + 'crona-illustration.png',
        alt: 'Crona character illustration',
        description: 'Soul Eater fan art',
        tools: ['Krita'],
    }),
    new IllustrationWorkItem({
        title: 'Vampires',
        image: assetFolder + 'vampires-illustration.png',
        alt: 'Vampire illustration',
        description: '',
        tools: ['Krita'],
    }),
    new IllustrationWorkItem({
        title: 'Cell',
        image: assetFolder + 'cell-illustration.png',
        alt: 'Cell character illustration',
        description: 'Dragon Ball fan art',
        tools: ['Krita'],
    }),
]
