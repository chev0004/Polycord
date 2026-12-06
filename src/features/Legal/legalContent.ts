export type LegalDocumentId = 'terms' | 'privacy' | 'guidelines';

export type LegalSection = {
  heading: string;
  paragraphs?: string[];
  list?: string[];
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

const LAST_UPDATED = '2026-12-06';
const SUPPORTER_UPDATED = '2026-11-29';

const en: Record<LegalDocumentId, LegalDocumentContent> = {
  terms: {
    lastUpdated: LAST_UPDATED,
    intro:
      'These terms are an agreement between you and the individual who operates Polycord, called "we" or "us" here. Polycord is a language-exchange service for discovering language partners, made up of this website and the Polycord Discord app. Polycord Supporter is its optional paid subscription. These terms cover all three. By signing in or browsing public profiles you agree to them. We have kept the language plain on purpose, but it is still a binding agreement.',
    sections: [
      {
        heading: 'Who can use Polycord',
        paragraphs: [
          'You must be at least 13 years old, or the minimum digital-consent age in your country if it is higher, to use Polycord. By signing in with Discord, you confirm that you meet this age. Polycord is built for finding language partners, not for dating or any adult activity.',
          'If you are under the age of majority where you live, your parent or guardian must review and agree to these terms.',
          'If you use Polycord on behalf of an organisation, you confirm that you may accept these terms for it.',
        ],
      },
      {
        heading: 'Your account and Discord sign-in',
        paragraphs: [
          'Polycord uses Discord to sign you in. We never see or store your Discord password. You are responsible for keeping your Discord account secure, and for everything that happens under your Polycord account.',
          'You can delete your Polycord account at any time from Settings. This removes your profile from discovery and signs out your sessions. It does not delete your Discord account or revoke Polycord’s Discord authorization; remove Polycord under Discord User Settings > Authorized Apps to do that.',
        ],
      },
      {
        heading: 'Your profile and content',
        paragraphs: [
          'You own what you write in your profile. By making a profile public you give us permission to display it to other people in discovery and on shareable public profile links.',
          'Keep your profile honest and appropriate. Do not post other people’s private information, illegal content, or anything that breaks the Community Guidelines.',
        ],
      },
      {
        heading: 'Acceptable use',
        paragraphs: ['You agree not to:'],
        list: [
          'post sexual, pornographic, or otherwise NSFW content anywhere on your profile',
          'use discovery for anything other than finding language partners, including dating, hookups, or promotion',
          'solicit, advertise, trade, sell, or buy sexual content or services, or use your profile to arrange any of that',
          'post, link to, or request illegal content or activity of any kind',
          'share, request, or promote child sexual abuse material, or engage in grooming, sexual solicitation of minors, or child exploitation or abuse',
          'harass, threaten, or abuse other members',
          'use Polycord to spam, scam, or advertise unrelated services',
          'scrape, copy, or republish member profiles or usernames in bulk',
          'use scripts or bots to bump or use other features, or otherwise get around rate limits',
          'attempt to break, overload, or reverse engineer the service',
          'impersonate another person or misrepresent who you are',
        ],
      },
      {
        heading: "Discord's rules apply too",
        paragraphs: [
          "Polycord is built on top of Discord: every profile belongs to a Discord account and every connection happens there. Anything that Discord's Terms of Service or Community Guidelines prohibit is also prohibited on Polycord, and we treat it exactly like a breach of these terms.",
        ],
      },
      {
        heading: 'Reports and enforcement',
        paragraphs: [
          'Use the report action on a profile to flag violations. We may warn members, hide profiles, and suspend or ban accounts, and we may report unlawful activity to Discord or the appropriate authorities. For suspected child exploitation, report the profile or account without downloading, copying, or forwarding abusive material.',
        ],
      },
      {
        heading: 'Supporter and payments',
        paragraphs: [
          'Polycord Supporter is an optional paid subscription that adds the features listed in Settings. It is sold for US$2.99 a month in two places in Discord: as the Polycord Supporter subscription tier in the Polycord Discord server, and as an app subscription in the Polycord Discord app’s store. Both give the same Supporter, so you only need one. We are the seller. You check out in Discord, which collects the payment on our behalf under its own terms. We do not take payments on this website and never receive your card or bank details.',
          'Supporter applies to the Polycord account that signs in with the Discord account you subscribe with. Either subscription renews each month until you cancel it in Discord under User Settings > Subscriptions. Deleting your Polycord account does not cancel it.',
          'The server tier requires joining the Polycord Discord server. You have Supporter while you hold the tier role, including during a free trial. Each purchase or renewal also gives you one calendar month of Supporter from its date. If you leave the server or are removed from it, Discord cancels your next renewal, and you keep Supporter until that paid month ends. A free trial adds no paid month, and rejoining the server adds no time.',
          'The app subscription does not require joining the server. You have Supporter while it is active. If you cancel it, you keep Supporter until the period you paid for ends. If Discord refunds it, Supporter from it ends.',
          'If Settings does not show your subscription, message the moderators in the Polycord Discord server. For a server tier purchase, include the date shown in your Discord billing details. If we give your account Supporter without charge, Settings shows when it ends.',
        ],
      },
      {
        heading: 'Changes and availability',
        paragraphs: [
          'Polycord keeps evolving, so features may change, pause, or be removed. We may update these terms as the service grows; when we make a material change we will update the date at the top of this page.',
        ],
      },
      {
        heading: 'Disclaimers and liability',
        paragraphs: [
          'Polycord helps you find people, but we cannot vet every member, so use your own judgement before sharing personal details or meeting anyone. The service is provided "as is" without warranties, and to the extent the law allows, we are not liable for indirect or incidental damages arising from your use of it.',
        ],
      },
      {
        heading: 'Contact',
        paragraphs: [
          'For questions about these terms, message the moderators in the Polycord Discord server, linked at the bottom of every page.',
        ],
      },
    ],
  },
  privacy: {
    lastUpdated: SUPPORTER_UPDATED,
    intro:
      'Polycord is run by an individual operator, called "we" in this policy. It explains what we collect, why, and the control you have over it. We try to collect as little as we need to run a language-partner discovery service, and we never sell your personal data.',
    sections: [
      {
        heading: 'Minors',
        paragraphs: [
          'Polycord is for users aged 13 and above, subject to any higher minimum age where they live. We do not knowingly collect personal information from users below that age. If you believe an underage child has provided information, message the moderators in the Polycord Discord server, linked at the bottom of every page so we can review and remove the account and personal data as appropriate.',
        ],
      },
      {
        heading: 'Information we collect',
        paragraphs: [
          'We collect information when you sign in and use Polycord:',
        ],
        list: [
          'Discord account data you authorise at sign-in: your Discord ID, username, display name, and avatar. Polycord does not request or save your email address at sign-in.',
          'Profile data you choose to add: languages, proficiency, country, timezone, availability, bio, tags, card styling, and voice introductions.',
          'Usage data: product events, timestamps, locale, and limited feature metadata. Events from signed-in users can be linked to their account.',
          'Service data: saved profiles, blocks, reports, moderation records, notifications, preferences, and technical logs, including IP addresses for abuse prevention.',
          'If you enable browser push notifications, we store your browser subscription endpoint and delivery keys. For Supporter, we store when your Supporter access ends and the details listed under Supporter purchases.',
        ],
      },
      {
        heading: 'How we use your information',
        paragraphs: [
          'We use your data to show your profile in discovery, to power features such as saved profiles and availability overlap, and to keep the service secure. Usage data shows us how often people start and finish setting up a profile, save other members’ profiles, and use discovery, bumps, and boosts.',
        ],
      },
      {
        heading: 'What is public on your profile',
        paragraphs: [
          'When your profile is set to public, the details you add to it are visible to other members and to anyone with your public profile link, including people who are not signed in.',
          'Signed-in members can see and copy your Discord username. Logged-out visitors can see and copy it only if you allow anonymous copying in Settings. You choose whether your timezone is displayed in Settings or the profile editor, and whether your availability is displayed in the profile editor.',
          'Blocking hides two signed-in accounts from each other. A public profile can still be viewed by anyone who is signed out.',
          'Viewing or sharing someone’s profile, or copying their username, can notify them. While you are signed in, profile owners with Supporter see your display name and avatar in those notifications. Anonymous browsing, a Supporter setting, keeps your name and avatar out of those notifications. Activity while signed out stays anonymous.',
        ],
      },
      {
        heading: 'Analytics',
        paragraphs: [
          'Product analytics records events such as sign-ups, profile saves, searches, views, and username copies. Events may include your account ID, locale, language selections, country, and the profile owner’s account ID. We do not collect Discord message content.',
          'Turn off Product analytics in Settings to stop future product events associated with your signed-in account, including browser and server events. This does not erase earlier events or disable records needed for features, notifications, security, or billing. Signed-out events are not associated with your signed-in preference.',
          'Discovery can show sponsored spots, which Supporters do not see. Polycord serves their images itself and counts how often each spot is shown and clicked only as totals, without recording who saw or clicked it. Sponsors receive only those totals, and receive nothing from your browser unless you follow their link.',
        ],
      },
      {
        heading: 'The Polycord Discord app',
        paragraphs: [
          'When you use a Polycord app command in Discord, Discord sends the app your Discord account details, the server or conversation you used it in, and what you entered in the command. The app uses your Discord ID only to find your public profile and answer the command, and we do not store any of it.',
          'The /profile command posts your profile card where you used it. The card shows the same details as your public profile, and nothing is posted if your profile is not public.',
        ],
      },
      {
        heading: 'Supporter purchases',
        paragraphs: [
          'Supporter is bought in Discord, which handles your payment under its own privacy policy. We never receive your card or bank details.',
          'The Polycord Discord app watches the Supporter tier role and the purchase and renewal messages in the Polycord Discord server. It sends polycord.net the Discord ID of the member, whether they hold the role, and details of each purchase or renewal. We keep whether you hold the role, the ID of each purchase message, which shows when it was sent, and the date each paid month ends. We keep these under your Discord ID even if you have no Polycord account, so Supporter applies when you sign in. If we add a missed purchase by hand, we use the date from your Discord billing details.',
          'For the app subscription, Discord tells the Polycord Discord app when a subscription starts, is cancelled, ends, or is refunded. The app sends polycord.net the subscriber’s Discord ID, Discord’s ID for the subscription, and when it ends. We keep these under your Discord ID in the same way, and remove a subscription’s record when Discord refunds it.',
        ],
      },
      {
        heading: 'Cookies and browser storage',
        paragraphs: [
          'We use cookies to keep you signed in, to secure the Discord sign-in, and to remember your language. Your other preferences are stored with your account. Session storage in your browser keeps unsaved profile, settings, and onboarding drafts and your place in discovery until the tab is closed.',
        ],
      },
      {
        heading: 'How we share information',
        paragraphs: [
          'We share data with providers that host Polycord and run its infrastructure, Discord for sign-in, and your browser’s push service when you enable notifications. We may disclose information if the law requires it or to protect members’ safety. We never sell your personal data.',
        ],
      },
      {
        heading: 'Data retention',
        paragraphs: [
          'Deleting your account removes your account, profile, settings, voice introduction, saved profiles, blocks, reports involving you, inbox notifications, boosts, and push subscriptions, and stops your existing sessions.',
          'Analytics events, moderation actions, and abuse-prevention logs remain with the link to your account cleared, and their metadata, notes, or IP addresses can remain. Rate-limit counters, your display name and avatar in notifications already delivered to other members, payment-provider records, and backups are not removed by deletion. Your Supporter role status, purchase records and app subscription records stay under your Discord ID, so paid time still applies if you sign in again. If your account has a moderation restriction, your Discord ID and that restriction are kept to prevent ban evasion.',
        ],
      },
      {
        heading: 'Export and deletion',
        paragraphs: [
          'You can download your account, complete profile, settings, voice introduction, saved profiles, blocks, submitted reports, inbox state, boosts, push registrations, Supporter records, and account-linked activity as JSON from Settings. The export leaves out other people’s private data and delivery credentials. You can also delete your account there. For access, correction, deletion, or restriction requests beyond those controls, message the moderators in the Polycord Discord server, linked at the bottom of every page.',
        ],
      },
      {
        heading: 'Security',
        paragraphs: [
          'Polycord is served only over HTTPS. You sign in through Discord, so we never see your password, and we use your Discord sign-in token once without keeping it. No online service is perfectly secure, so please keep your Discord account protected, since it is how you sign in.',
        ],
      },
      {
        heading: 'Contact',
        paragraphs: [
          'For privacy questions, message the moderators in the Polycord Discord server, linked at the bottom of every page.',
        ],
      },
    ],
  },
  guidelines: {
    lastUpdated: LAST_UPDATED,
    intro:
      'Polycord works when people feel safe reaching out. These guidelines describe what we expect from everyone here and what happens when someone crosses the line. They apply to your profile and to how you treat other members.',
    sections: [
      {
        heading: 'Be respectful',
        paragraphs: [
          'Treat other learners the way you would want to be treated. People come here from many countries and cultures, at every level of fluency. Be patient with mistakes and welcoming to beginners.',
        ],
      },
      {
        heading: 'Keep it about language learning',
        paragraphs: [
          'Polycord is for finding language partners and study buddies. It is not a dating service, and it is never a place for adult content. Keep your profile and your first messages focused on learning, and respect people who only want a study partner.',
          'Profiles exist to find language partners, full stop. Profiles set up for anything else, whether that is seeking dates, self-promotion, or advertising, trading, selling, or buying explicit material, will be removed even when nothing explicit appears on the profile itself.',
        ],
      },
      {
        heading: 'Respect privacy and consent',
        paragraphs: [
          'Do not share anyone’s personal information without their consent, and do not pressure others to move to private channels, share contact details, or send money. Only share what you are comfortable making public.',
        ],
      },
      {
        heading: 'What is not allowed',
        paragraphs: [
          'The following will get content removed or accounts actioned:',
        ],
        list: [
          'harassment, hate speech, or threats of any kind',
          'sexual or otherwise NSFW content anywhere on a profile',
          'soliciting, advertising, trading, selling, or buying sexual content or services',
          'child sexual abuse material, grooming, sexual solicitation of minors, or any child exploitation or abuse',
          'illegal content or activity of any kind',
          'using discovery for dating, hookups, or anything else that is not language learning',
          'spam, scams, phishing, or unsolicited advertising',
          'sharing private information about others without consent',
          'impersonation or deliberately misleading profiles',
          'false, bad-faith, or mass reports',
          'using scripts or bots to bump or use other features, or otherwise getting around rate limits',
          'collecting member profiles or usernames in bulk',
          'using another account to get around a limit, suspension, or ban',
          "anything that Discord's Terms of Service or Community Guidelines prohibit",
        ],
      },
      {
        heading: "Discord's rules apply here",
        paragraphs: [
          "Every Polycord profile is attached to a Discord account, so Discord's Terms of Service and Community Guidelines are the baseline everywhere on Polycord. If something would get you actioned on Discord, it gets you actioned here too, and we may also report it to Discord.",
        ],
      },
      {
        heading: 'Reporting and blocking',
        paragraphs: [
          'If someone makes you uncomfortable, you can block them so that, while you are both signed in, neither of you sees the other’s profile and their activity no longer reaches your inbox. A public profile can still be viewed by anyone who is signed out. You can also report a profile so our team can review it. Reports are confidential. Blocking is immediate and does not notify the other person.',
          'For suspected child exploitation, report the profile or account. Do not download, copy, or forward abusive material.',
        ],
      },
      {
        heading: 'How we enforce the rules',
        paragraphs: [
          'Depending on what happened, we may warn a member, hide a profile, or suspend or ban an account. Warnings appear in the member’s inbox. Serious safety issues, especially anything involving the safety of minors, may be reported to the relevant authorities.',
        ],
      },
      {
        heading: 'Staying safe',
        paragraphs: [
          'Take normal precautions when talking to people you have just met online. Be cautious about sharing personal details, and trust your instincts. If something feels wrong, stop and report it.',
        ],
      },
      {
        heading: 'Contact',
        paragraphs: [
          'You can report a profile in the app or message the moderators in the Polycord Discord server, linked at the bottom of every page.',
        ],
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
