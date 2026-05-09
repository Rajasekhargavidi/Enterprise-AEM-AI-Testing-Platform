// AI Generated Code by Deloitte + Cursor (BEGIN)

/**
 * Deloitte priority AEM Sites templates — display names shown in Create Page wizard.
 *
 * Regression runs pass each entry as {@link AuthorAgent} `templatePath`; the authoring
 * agent resolves templates via last-segment Title match when full JCR `data-id` is unknown.
 */

export const AEM_PRIORITY_TEMPLATE_DISPLAY_NAMES = [
  'Home Page',
  'Blog-Perspective',
  'Perspectives Template',
  'Analysis Template',
  'Research',
  'Generic Details',
  'GIR Details Template',
  'GIR Landing Template',
  'Contact Us',
  'Submit RFP',
  'Custom forms',
  'Eloqua',
  'Marketo',
  'Paradot',
  'Global Office Locations',
  'Member Firm Office Location',
  'Press Release',
  'Generic Content',
  'Thank You',
  'Who we are',
  'Generic Landing',
  'Industries Details',
  'Service Details',
  'Profile Template',
  'Search Results',
  'Alliance Landing',
  'Restricted Custom',
  'Office Details',
  'Event Details',
  'Our Thinking Landing',
  'Industries Landing',
  'Service Landing',
  'What we do',
  'Capabilities Details',
  'Capabilities Landing',
  'VIP Profile',
  'Product Details',
  'Product Landing',
  'Alliance Details V2',
  'Career Details V2',
  'Career Landing V2',
  'Research Landing',
  'Events Premium - main',
  'Event premium - info',
  'Collections',
  'MultiUserFilter',
  'L2 landing for regional sites',
  'Storytelling Client and Purpose Details',
  'Storytelling landing',
  'Story telling :Talent Details',
  'Premium Initiatives Landing',
  'Premium Initiatives Details',
] as const satisfies readonly string[];

export type AemPriorityTemplateDisplayName = (typeof AEM_PRIORITY_TEMPLATE_DISPLAY_NAMES)[number];

export function getPriorityAemTemplates(): readonly AemPriorityTemplateDisplayName[] {
  return AEM_PRIORITY_TEMPLATE_DISPLAY_NAMES;
}

export function priorityTemplateSlug(displayName: string): string {
  return displayName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9:]+/gi, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// AI Generated Code by Deloitte + Cursor (END)
