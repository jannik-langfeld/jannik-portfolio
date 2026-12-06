export const languages = { de: 'Deutsch', en: 'English' } as const;
export type Lang = keyof typeof languages;
export const langs = Object.keys(languages) as Lang[];

export const ui = {
  de: {
    'nav.projects': 'Projekte',
    'nav.career': 'Lebenslauf',
    'nav.about': 'Über mich',
    'nav.contact': 'Kontakt',
    'nav.skip': 'Zum Inhalt springen',
    'home.eyebrow': 'Jannik Langfeld / Engineering Portfolio',
    'home.title': 'Ideen werden Realität.',
    'home.lead': 'Mechanik. Elektronik. Software. Projekte, die ich selbst gebaut habe.',
    'home.cta': 'Projekte entdecken',
    'projects.title': 'Projekte',
    'projects.more': 'Projekt ansehen',
    'project.specs': 'Technische Daten',
    'project.specsEmpty': 'Verifizierte Daten folgen. Hier steht nur, was belegt ist.',
    'project.technologies': 'Technologien',
    'project.back': 'Alle Projekte',
    'source.measured': 'gemessen',
    'source.datasheet': 'Datenblatt',
    'source.estimated': 'geschätzt',
    'status.draft': 'In Arbeit',
    'career.title': 'Lebenslauf',
    'career.pending': 'Lebenslauf und bestätigte Stationen folgen hier.',
    'footer.note': 'Portfolio in Entwicklung',
    'about.title': 'Über mich',
    'about.pending': 'Persönliche Geschichte, Motivation, Porträt und Interessen folgen, sobald Jannik das Material freigegeben hat.',
  },
  en: {
    'nav.projects': 'Projects',
    'nav.career': 'Career',
    'nav.about': 'About',
    'nav.contact': 'Contact',
    'nav.skip': 'Skip to content',
    'home.eyebrow': 'Jannik Langfeld / Engineering Portfolio',
    'home.title': 'Ideas become reality.',
    'home.lead': 'Mechanics. Electronics. Software. Projects I built myself.',
    'home.cta': 'Explore projects',
    'projects.title': 'Projects',
    'projects.more': 'View project',
    'project.specs': 'Specifications',
    'project.specsEmpty': 'Verified data to follow. Only what is documented appears here.',
    'project.technologies': 'Technologies',
    'project.back': 'All projects',
    'source.measured': 'measured',
    'source.datasheet': 'datasheet',
    'source.estimated': 'estimated',
    'status.draft': 'Work in progress',
    'career.title': 'Career',
    'career.pending': 'Résumé and verified career milestones will appear here.',
    'footer.note': 'Portfolio in development',
    'about.title': 'About',
    'about.pending': 'Personal story, motivation, portrait and interests will follow once Jannik has approved the material.',
  },
} as const satisfies Record<Lang, Record<string, string>>;

export type UiKey = keyof (typeof ui)['de'];
export const t = (lang: Lang, key: UiKey) => ui[lang][key];
export const otherLang = (lang: Lang): Lang => (lang === 'de' ? 'en' : 'de');
