export type LegalDocumentId = 'terms' | 'privacy' | 'guidelines';

export type LegalSection = {
  heading: string;
  paragraphs?: string[];
  list?: string[];
  contact?: string;
};

export type LegalDocumentContent = {
  lastUpdated: string;
  intro: string;
  sections: LegalSection[];
};

export const LEGAL_DOCUMENT_IDS: LegalDocumentId[] = [
  'terms',
  'privacy',
  'guidelines',
];

export const LEGAL_CANONICAL_LOCALE = 'en';

const LAST_UPDATED = '2026-12-07';

const en: Record<LegalDocumentId, LegalDocumentContent> = {
  terms: {
    lastUpdated: LAST_UPDATED,
    intro:
      'These terms govern use of the Polycord website, the Polycord Discord app, and the optional Polycord Supporter subscription. They are an agreement between you and the individual who operates Polycord. By logging in or browsing public profiles, you agree to these terms.',
    sections: [
      {
        heading: 'Who can use Polycord',
        paragraphs: [
          'You must be at least 13 years old and meet any higher minimum digital consent age in your country. By logging in with Discord, you confirm that you meet the applicable age requirement.',
          'If you are under the age of majority where you live, your parent or guardian must review and agree to these terms.',
          'If you use Polycord on behalf of an organisation, you confirm that you are authorised to accept these terms on its behalf.',
        ],
      },
      {
        heading: 'Your account and Discord login',
        paragraphs: [
          'Polycord uses Discord to log you in. Polycord does not receive or store your Discord password. You are responsible for securing your Discord account and for activity on your Polycord account.',
          'You can delete your Polycord account in Settings. This removes your profile from Discovery and ends your sessions. Your Discord account and its authorisation for Polycord are separate. To revoke access, remove Polycord from Authorized Apps in Discord User Settings.',
        ],
      },
      {
        heading: 'Your profile and content',
        paragraphs: [
          'You retain ownership of what you write in your profile. When you publish it, you give Polycord permission to display it in Discovery and through its public profile link.',
          'Use accurate profile information. Do not post another person’s private information, illegal content, or material prohibited by the Community Guidelines.',
        ],
      },
      {
        heading: 'Acceptable use',
        list: [
          'Do not post sexual or other NSFW content on your profile.',
          'Use Discovery only to find language partners. Dating, hookups, and promotion are prohibited.',
          'Do not solicit, advertise, trade, sell, or buy sexual content or services, or use your profile to arrange them.',
          'Do not post, link to, or request illegal content or activity.',
          'Do not share, request, or promote child sexual abuse material, groom or sexually solicit minors, or otherwise exploit or abuse children.',
          'Do not harass, threaten, or abuse other members.',
          'Do not spam, scam, or advertise unrelated services.',
          'Do not scrape, copy, or republish member profiles or usernames in bulk.',
          'Do not automate bumps or other features with scripts or bots, or bypass rate limits.',
          'Do not attempt to disrupt, overload, or reverse engineer the service.',
          'Do not impersonate another person or misrepresent your identity.',
        ],
      },
      {
        heading: 'Discord terms and guidelines',
        paragraphs: [
          'Discord’s Terms of Service and Community Guidelines also apply to your use of Polycord. Conduct prohibited under either Discord policy is a violation of these terms.',
        ],
      },
      {
        heading: 'Reports and enforcement',
        paragraphs: [
          'Use the report option on a Polycord profile to report a violation. Report suspected child exploitation through the profile’s report option or by reporting the account to Discord.',
          'Polycord may issue warnings, hide profiles, suspend or ban accounts, and refer unlawful activity to Discord or the relevant authorities.',
        ],
      },
      {
        heading: 'Supporter and payments',
        paragraphs: [
          'The operator sells Supporter through Discord for US$2.99 per month. You can subscribe through the Polycord Discord server or the Polycord app’s store in Discord. Both subscriptions provide the Supporter features listed in Settings. Discord collects payment on the operator’s behalf under its own terms. Polycord does not collect payments on this website or receive card or bank details.',
          'Supporter applies to the Polycord account linked to the Discord account used to subscribe. Subscriptions renew monthly unless cancelled under Subscriptions in Discord User Settings. Deleting your Polycord account does not cancel your subscription.',
          'The server subscription requires membership in the Polycord Discord server. Supporter is active while you have the subscription role, including during a free trial. Each paid purchase or renewal grants one calendar month of access from the payment date. If you leave the server or are removed, server-role access ends and any remaining paid access continues until it expires. Check your subscription in Discord and cancel it there if it is still set to renew. A free trial or rejoining the server does not add paid time.',
          'The app subscription does not require server membership. If you cancel, access continues until the end of the paid period. If Discord refunds the subscription, access from that subscription ends.',
          'If your subscription does not appear in Settings, contact the moderators. For a server subscription, include the purchase date shown in your Discord billing history. Settings shows when any Supporter access granted at no charge expires.',
        ],
      },
      {
        heading: 'Changes and availability',
        paragraphs: [
          'Polycord may change, suspend, or remove features. For material changes to these terms, Polycord will update the date shown on this page.',
        ],
      },
      {
        heading: 'Disclaimers and liability',
        paragraphs: [
          'Polycord does not verify every member. Use your judgement before sharing personal information or meeting another member. The service is provided “as is” without warranties. To the extent permitted by law, the operator is not liable for indirect or incidental damages arising from use of the service.',
        ],
      },
      {
        heading: 'Contact',
        contact:
          'For questions about these terms, contact the moderators in the',
      },
    ],
  },
  privacy: {
    lastUpdated: LAST_UPDATED,
    intro:
      'This policy describes how the individual who operates Polycord collects, uses, shares, and retains personal data when you use the website or the Polycord Discord app.',
    sections: [
      {
        heading: 'Minors',
        paragraphs: [
          'Polycord is for people aged 13 or older who meet any higher minimum age where they live. Polycord does not knowingly collect personal data from people below that age. If you believe an underage child has provided personal data, use the contact link below. Polycord will review the report and remove the account and personal data as appropriate.',
        ],
      },
      {
        heading: 'Information we collect',
        list: [
          'When you log in, Discord provides your account ID, username, display name, and avatar. Polycord does not request your email address from Discord.',
          'When you create or edit your profile, Polycord stores the information you add, including your languages, proficiency, country or region, time zone, availability, bio, tags, card styling, and voice introduction.',
          'As you use Polycord, it records usage events, timestamps, and information about the action taken. See Analytics for details.',
          'Polycord stores saved profiles, blocks, reports, moderation records, notifications, preferences, and technical logs. It records IP addresses to prevent abuse.',
          'If you enable browser push notifications, Polycord stores the browser’s subscription address and delivery keys.',
          'If you have Supporter access, Polycord stores when it ends and the records described under Supporter purchases.',
        ],
      },
      {
        heading: 'How we use your information',
        paragraphs: [
          'Polycord uses this information to display profiles in Discovery, provide features such as saved profiles and availability comparisons, and prevent abuse. Usage data measures profile setup starts and completions, profile saves, and use of Discovery, bumps, and boosts.',
        ],
      },
      {
        heading: 'Public profiles and notifications',
        paragraphs: [
          'Making a profile public allows it to appear in Discovery and makes it available through its public link, including to visitors who are logged out.',
          'Members who are logged in can view and copy the Discord username on a public profile. Logged-out visitors can do so only if you enable Allow guests to copy your username. You can choose whether to show your time zone in Settings or the profile editor and whether to show availability in the profile editor.',
          'Blocking hides your profiles from each other while both accounts are logged in. A profile that remains public is still accessible to visitors who are logged out.',
          'Polycord can notify profile owners of views, shares, and Discord username copies. When a notification is sent, a profile owner with Supporter sees the display name and avatar of a member who was logged in and browsing by name. Browse profiles anonymously in Settings hides your name and avatar from these notifications. Activity while logged out is anonymous.',
        ],
      },
      {
        heading: 'Analytics',
        paragraphs: [
          'Polycord records product events such as sign-ups, profile saves, visits to Discovery, and username copies. For account-linked events, such as profile saves, Polycord records your account ID when you are logged in. Events include the site language when the feature supplies it. Profile setup records your primary language and the number of languages you’re learning. Profile saves record the number of languages you’re learning. When a username copy is recorded for a profile owner, the event includes that owner’s Polycord account ID. Polycord does not collect Discord message content for analytics.',
          'Turn off Share usage data in Settings to stop future analytics events linked to your account, including events recorded in the browser or on the server. This does not delete earlier events or prevent records needed for features, notifications, security, or billing. Logged-out events are recorded separately from your account preference.',
          'Discovery displays sponsored spots to visitors without Supporter. Polycord hosts the images and counts impressions and clicks in aggregate without identifying who saw or clicked each spot. Sponsors receive aggregate counts. Your browser contacts a sponsor’s site only if you follow its link.',
        ],
      },
      {
        heading: 'The Polycord Discord app',
        paragraphs: [
          'When you use a Polycord command, Discord sends the app your account details, where you used the command, and what you entered. Polycord uses your Discord ID to identify your public profile and respond. The app does not retain the Discord command payload.',
          'The /profile command posts a card with your public profile details where you used the command. It posts no profile card if your profile is private.',
        ],
      },
      {
        heading: 'Supporter purchases',
        paragraphs: [
          'Discord processes payments under its own privacy policy. Polycord does not receive card or bank details.',
          'For server subscriptions, Polycord records your Discord ID, whether you have the Supporter role, and the reference and paid-through date for each purchase or renewal. If moderators add a missing purchase, they use the date in your Discord billing history.',
          'For app subscriptions, Polycord records your Discord ID, the subscription ID supplied by Discord, and when access ends. A refund removes that subscription record.',
          'Polycord stores these records under your Discord ID, including before you create a Polycord account, to apply Supporter access when you log in.',
        ],
      },
      {
        heading: 'Cookies and browser storage',
        paragraphs: [
          'Polycord uses cookies to maintain your session, secure Discord login, and remember your language. Other preferences are stored with your account. Browser session storage keeps unsaved profile, settings, and onboarding drafts and your place in Discovery until you close the tab.',
        ],
      },
      {
        heading: 'How we share information',
        paragraphs: [
          'Polycord shares data with its hosting and infrastructure providers, with Discord for login, and with your browser’s push service if you enable notifications. Polycord may disclose information where required by law or to protect members’ safety. Polycord does not sell personal data.',
        ],
      },
      {
        heading: 'Data retention',
        paragraphs: [
          'Deleting your account removes your account, profile, settings, voice introduction, saved profiles, blocks, reports involving you, inbox notifications, boosts, and push subscriptions. It also ends your sessions.',
          'Analytics events, moderation actions, and abuse prevention logs are retained after their link to your account is removed. Those records can still contain event details, moderation notes, or IP addresses. Deletion does not remove rate-limit counters, your display name or avatar in notifications already delivered to other members, payment provider records, or backups.',
          'Polycord retains Supporter role and purchase records and app subscription records under your Discord ID so any remaining paid access applies if you return. If a moderation restriction applies to your account, Polycord retains your Discord ID and the restriction to enforce it.',
        ],
      },
      {
        heading: 'Export and deletion',
        paragraphs: [
          'In Settings, you can delete your account or download a JSON export of your account, complete profile, settings, voice introduction, saved profiles, blocks, submitted reports, inbox status, boosts, push registrations, Supporter records, and account activity. The export excludes other people’s private data and push delivery credentials.',
          'Use the contact link below for other requests to access, correct, delete, or restrict processing of your personal data.',
        ],
      },
      {
        heading: 'Security',
        paragraphs: [
          'Polycord uses HTTPS. Discord handles authentication. Polycord does not receive your Discord password. It uses the access token Discord provides to retrieve your account details during login and does not retain it.',
        ],
      },
      {
        heading: 'Contact',
        contact:
          'For questions or requests about your personal data, contact the moderators in the',
      },
    ],
  },
  guidelines: {
    lastUpdated: LAST_UPDATED,
    intro:
      'These guidelines apply to Polycord profiles and to conduct involving other members, including contact through Discord related to your use of Polycord.',
    sections: [
      {
        heading: 'Conduct toward other members',
        paragraphs: [
          'Respect other members’ boundaries and language proficiency. Stop contacting anyone who asks you to stop.',
        ],
      },
      {
        heading: 'Use of profiles',
        paragraphs: [
          'Use Polycord to find language exchange partners. Keep your profile and initial messages focused on language learning.',
          'Profiles used for dating, hookups, self-promotion, or solicitation, advertising, trading, selling, or buying sexual content or services will be removed even if the profile contains no explicit material.',
        ],
      },
      {
        heading: 'Privacy and consent',
        paragraphs: [
          'Do not publish another person’s private information without consent. Do not pressure other members to share contact details or send money. Share only information you are comfortable making public.',
        ],
      },
      {
        heading: 'Prohibited conduct',
        list: [
          'Harassment, hate speech, or threats',
          'Sexual or other NSFW content on a profile',
          'Soliciting, advertising, trading, selling, or buying sexual content or services',
          'Child sexual abuse material, grooming, sexual solicitation of minors, or other child exploitation or abuse',
          'Illegal content or activity',
          'Using Discovery for dating, hookups, or purposes unrelated to language learning',
          'Spam, scams, phishing, or unsolicited advertising',
          'Sharing another person’s private information without consent',
          'Impersonation or deliberately misleading profiles',
          'False reports, bad-faith reports, or mass reporting',
          'Using scripts or bots to automate bumps or other features, or bypassing rate limits',
          'Collecting member profiles or usernames in bulk',
          'Using another account to bypass a limit, suspension, or ban',
        ],
      },
      {
        heading: 'Discord terms and guidelines',
        paragraphs: [
          'Conduct prohibited by Discord’s Terms of Service or Community Guidelines is also prohibited on Polycord. Polycord may refer violations to Discord.',
        ],
      },
      {
        heading: 'Reporting and blocking',
        paragraphs: [
          'Use the report option on a profile to submit a confidential report. For suspected child exploitation, report the profile on Polycord or report the account to Discord.',
          'Blocking takes effect immediately and the other member is not notified. While you are both logged in, neither of you can see the other’s profile, and their activity no longer reaches your inbox. A public profile remains accessible to logged-out visitors.',
        ],
      },
      {
        heading: 'Enforcement',
        paragraphs: [
          'Polycord may warn members, hide or remove profiles, or suspend or ban accounts. Warnings appear in the member’s inbox. Polycord may report serious safety issues, including threats to minors, to the relevant authorities.',
        ],
      },
      {
        heading: 'Contact',
        contact: 'Contact the moderators in the',
      },
    ],
  },
};

const documentsByLocale: Record<
  string,
  Record<LegalDocumentId, LegalDocumentContent>
> = {
  en,
};

export type ResolvedLegalDocument = {
  content: LegalDocumentContent;
  isFallback: boolean;
};

export const getLegalDocument = (
  locale: string,
  id: LegalDocumentId,
): ResolvedLegalDocument => {
  const localized = documentsByLocale[locale]?.[id];

  if (localized) {
    return { content: localized, isFallback: false };
  }

  return {
    content: documentsByLocale[LEGAL_CANONICAL_LOCALE][id],
    isFallback: locale !== LEGAL_CANONICAL_LOCALE,
  };
};
