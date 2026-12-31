// The app's view of the shared profile and hub rules. The rules themselves live in
// scripts/biz-rules.mjs so the build-time HTML generator and the app cannot drift apart.
import overridesJson from '../../scripts/seo-protected-overrides.json';
export * from '../../scripts/biz-rules.mjs';

/** SEO-protected profiles that keep a public page although they fail the quality floor. */
export const PROTECTED_OVERRIDES = new Set<string>((overridesJson.overrides as string[]).map(s => s.toLowerCase()));
