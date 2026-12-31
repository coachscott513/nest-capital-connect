/** Private Advisory Desk rules shared by the form and its tests. The database repeats every check. */
export type DeskKind = 'media' | 'technology' | 'tools' | 'real_estate';
export type Tri = 'no' | 'yes' | 'unsure';
export type ContactChannel = 'email' | 'text' | 'call';

export const DESK_TOPICS: { kind: Exclude<DeskKind, 'real_estate'>; label: string; hint: string }[] = [
  { kind: 'media', label: 'Media', hint: 'Coverage, a founder story or a correction, in confidence.' },
  { kind: 'technology', label: 'Technology', hint: 'Websites, systems and how your profile is presented.' },
  { kind: 'tools', label: 'Planning tools', hint: 'Questions about the planning tools or a tool you need.' },
];

/** The only approved premises routes. Nothing else may be offered. */
export const PREMISES_SERVICES = [
  { key: 'sell_business_or_building', label: 'Selling a business or building' },
  { key: 'lease_renewal', label: 'Lease renewal' },
  { key: 'second_location', label: 'Second location or warehouse' },
  { key: 'valuation', label: 'Property or business value' },
] as const;
export type PremisesService = typeof PREMISES_SERVICES[number]['key'];

/** A signed representation agreement or an accepted offer (Yes or Unsure) always goes to an authorized reviewer first. */
export const needsAuthorizedReview = (representation: Tri | '', acceptedOffer: Tri | '') =>
  representation === 'yes' || representation === 'unsure' || acceptedOffer === 'yes' || acceptedOffer === 'unsure';

const EMAIL = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;
export function contactValueError(channel: ContactChannel | '', value: string): string | null {
  const v = value.trim();
  if (!channel) return 'Choose how we may reach you.';
  if (channel === 'email') return EMAIL.test(v) && v.length <= 254 ? null : 'Enter a valid email address.';
  return /^[0-9+(). -]{7,24}$/.test(v) && v.replace(/\D/g, '').length >= 7 ? null : 'Enter a valid phone number.';
}

export const SHARED_FIELD_LABELS: Record<string, string> = {
  contact_name: 'Your name', contact_value: 'The contact detail you chose', safe_time: 'Your safe time to be reached',
  summary: 'Your description of what you need', destination_place: 'The location you named', service: 'The option you selected',
};
export const sharedFieldLabel = (key: string) => SHARED_FIELD_LABELS[key] || key.replace(/_/g, ' ');
