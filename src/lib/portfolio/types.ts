export interface Stat { value: string; label: string }
export interface Social { name: string; url: string }
export interface SkillGroup { category: string; items: string[] }

export interface PersonalInfo {
  initials: string;
  name: string;
  shortName: string;
  role: string;
  headline: string;
  tagline: string;
  bio: string;
  email: string;
  location: string;
  birthDate: string;
  languages: string;
  availability: string;
  projectsTitle?: string;
  projectsSubtitle?: string;
  contactTitle?: string;
  photo?: string;
  stats: Stat[];
  socials: Social[];
  skills: SkillGroup[];
}

export interface Lanyard {
  name: string;
  role: string;
  birthDate: string;
  location: string;
  languages: string;
  phone: string;
  mobility: string;
  authStatus: string;
  photo?: string;
}

export interface GalleryImage { url: string; caption: string; position?: string; zoom?: number }

export interface Project {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  year: string;
  client: string;
  role: string;
  summary: string;
  description: string;
  responsibilities: string[];
  challenge: string;
  solution: string;
  highlightResult: string;
  stack: string[];
  featuredImage: string;
  featuredPosition?: string;
  featuredZoom?: number;
  galleryImages: GalleryImage[];
  liveUrl?: string;
  hidden?: boolean;
}

export interface Experience {
  id: string;
  role: string;
  company: string;
  period: string;
  startYear: string;
  location: string;
  type: string;
  description: string;
  achievements: string[];
  technologies: string[];
  hidden?: boolean;
}

export interface Education {
  id: string;
  degree: string;
  institution: string;
  period: string;
  location: string;
  grade?: string;
  description: string;
  highlights: string[];
  certifications: string[];
  hidden?: boolean;
}

export interface Chapter { title: string; poster: string; video?: string; duration?: string; hidden?: boolean }

export interface VideoStory {
  id: string;
  title: string;
  project: string;
  summary: string;
  idea: string;
  link?: string;
  chapters: Chapter[];
  hidden?: boolean;
}

export interface PortfolioData {
  personalInfo: PersonalInfo;
  lanyard: Lanyard;
  projects: Project[];
  experience: Experience[];
  education: Education[];
  videos?: VideoStory[];
}
