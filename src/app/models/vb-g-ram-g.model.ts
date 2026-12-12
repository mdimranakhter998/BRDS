export interface VbNavItem {
  id: string;
  label: string;
  labelHi: string;
}

export interface VbFeature {
  icon: string;
  title: string;
  description: string;
  tone: 'orange' | 'blue' | 'teal' | 'green';
}

export interface VbLevel {
  icon: string;
  title: string;
  description: string;
  tone: 'green' | 'teal' | 'blue' | 'orange';
}

export interface VbStep {
  no: string;
  icon: string;
  title: string;
  description: string;
}

export interface VbSocialLink {
  label: string;
  icon: string;
  url: string;
}

/**
 * Integration points. Replace these values when real routes / URLs are available.
 */
export const VB_CONFIG = {
  loginRoute: '/login',
  dashboardRoute: '/dashboard',
  lastUpdated: '01 Dec 2026',
  // Placeholders until official URLs are supplied.
  socialLinks: [
    { label: 'X', icon: 'bi-twitter-x', url: '#' },
    { label: 'Facebook', icon: 'bi-facebook', url: '#' },
    { label: 'YouTube', icon: 'bi-youtube', url: '#' },
    { label: 'LinkedIn', icon: 'bi-linkedin', url: '#' }
  ] as VbSocialLink[],
  footerLinks: {
    information: ['Privacy Policy', 'Terms & Conditions', 'Accessibility', 'Help & Support']
  }
};

export const VB_NAV: VbNavItem[] = [
  { id: 'home', label: 'Home', labelHi: 'होम' },
  { id: 'about', label: 'About', labelHi: 'परिचय' },
  { id: 'features', label: 'Features', labelHi: 'विशेषताएँ' },
  { id: 'monitoring', label: 'Monitoring', labelHi: 'निगरानी' },
  { id: 'reports', label: 'Reports', labelHi: 'रिपोर्ट' },
  { id: 'resources', label: 'Resources', labelHi: 'संसाधन' },
  { id: 'contact', label: 'Contact', labelHi: 'संपर्क' }
];

/** Minimal translation dictionary; extend or swap for a real i18n service. */
export const VB_TRANSLATIONS: Record<'en' | 'hi', Record<string, string>> = {
  en: {
    officerLogin: 'Officer Login',
    exploreSystem: 'Explore the System',
    badge: 'DIGITAL GOVERNANCE INITIATIVE',
    govBihar: 'Government of Bihar',
    subtitle: 'Field Visit Monitoring System'
  },
  hi: {
    officerLogin: 'अधिकारी लॉगिन',
    exploreSystem: 'प्रणाली देखें',
    badge: 'डिजिटल गवर्नेंस पहल',
    govBihar: 'बिहार सरकार',
    subtitle: 'क्षेत्र भ्रमण निगरानी प्रणाली'
  }
};
