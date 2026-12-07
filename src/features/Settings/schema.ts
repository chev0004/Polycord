import { z } from 'zod';
import { locales } from '@/utils/locales';

export const settingsSchema = z.object({
  isPublic: z.boolean(),
  allowAnonymousCopy: z.boolean(),
  displayTimezone: z.boolean(),
  pushNotifications: z.boolean(),
  profileInteractionAlert: z.boolean(),
  profileViewAlert: z.boolean(),
  hideProfileVisits: z.boolean().nullable(),
  productAnalytics: z.boolean(),
  loadTracing: z.boolean().optional(),
  discoverySkeleton: z.boolean().optional(),
  applicationLanguage: z.enum(locales),
  timeFormat: z.enum(['12hr', '24hr']),
  languageDisplay: z.enum(['long', 'short']),
});

export type SettingsFormValues = z.infer<typeof settingsSchema>;

export const settingsDraftSchema = settingsSchema
  .omit({ pushNotifications: true, hideProfileVisits: true })
  .extend({ applicationLanguage: z.string() })
  .partial();
