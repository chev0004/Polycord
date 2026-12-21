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

const LAST_UPDATED = '2026-12-21';

const en: Record<LegalDocumentId, LegalDocumentContent> = {
  terms: {
    lastUpdated: LAST_UPDATED,
    intro:
      'These terms apply to the Polycord website and the Polycord Discord app. They are an agreement between you and the individual who operates Polycord. By logging in or browsing public profiles, you agree to these terms.',
    sections: [
      {
        heading: 'Who can use Polycord',
        paragraphs: [
          'You must be at least 13 years old and meet any higher minimum digital consent age in your country. By logging in with Discord, you confirm that you meet the applicable age requirement.',
          'If you are under the age of majority where you live, your parent or guardian must review and agree to these terms.',
          'If you use Polycord on behalf of an organisation, you confirm that you are authorized to accept these terms on its behalf.',
        ],
      },
      {
        heading: 'Your account and Discord login',
        paragraphs: [
          'Polycord uses Discord for login. We do not receive or store your Discord password. You are responsible for securing your Discord account and for activity on your Polycord account.',
          'You can delete your Polycord account at any time in Settings. This removes your profile from Discovery and ends your sessions. Your Discord account and its authorisation for Polycord are separate. To revoke access, remove Polycord from Authorized Apps in Discord User Settings.',
        ],
      },
      {
        heading: 'Your profile and content',
        paragraphs: [
          'You retain ownership of what you write in your profile. When you publish it, you give us permission to display it in Discovery and through its public profile link.',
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
          'We may issue warnings, hide profiles, suspend or ban accounts, and refer unlawful activity to Discord or the relevant authorities.',
          'Where we can, we show warnings in your inbox and tell you about suspensions and bans when you log in.',
        ],
      },
      {
        heading: 'Supporter and payments',
        paragraphs: [
          'The operator sells Supporter through Discord for US$2.99 per month. You can subscribe through the Polycord Discord server or the Polycord app’s store in Discord. You only need one subscription to use the Supporter features listed in Settings. Discord collects payment on the operator’s behalf under its own terms. We do not collect payments on this website or receive card or bank details.',
          'Supporter applies to the Polycord account linked to the Discord account used to subscribe. Subscriptions renew monthly unless cancelled under Subscriptions in Discord User Settings. Deleting your Polycord account does not cancel your subscription.',
          'The server subscription requires membership in the Polycord Discord server. Supporter is active while you have the subscription role. Each paid purchase or renewal grants one calendar month of access from the payment date. If you leave the server or are removed, server-role access ends and any remaining paid access continues until it expires. Check your subscription in Discord and cancel it there if it is still set to renew. Rejoining the server does not add paid time.',
          'The app subscription does not require server membership. If you cancel, access continues until the end of the paid period. If Discord refunds the subscription, access from that subscription ends.',
          'If your subscription does not appear in Settings, contact the moderators. For a server subscription, include the purchase date shown in your Discord billing history. Settings shows when any Supporter access granted at no charge expires.',
        ],
      },
      {
        heading: 'Changes and availability',
        paragraphs: [
          'We may change, suspend, or remove features. For material changes to these terms, we will update the date shown on this page.',
        ],
      },
      {
        heading: 'Disclaimers and liability',
        paragraphs: [
          'We do not verify every member. Use your judgement before sharing personal information or meeting another member. The service is provided “as is” without warranties. To the extent permitted by law, the operator is not liable for indirect or incidental damages arising from use of the service.',
        ],
      },
      {
        heading: 'Rights complaints',
        contact:
          'If you believe content on Polycord infringes your copyright or other rights, send a support ticket in the <link>Polycord Discord server</link>. Please describe the content, the profile it appears on, and the right you believe it infringes. If your request is unclear, we may not be able to handle it. We may hide or remove the content and tell the member who posted it.',
      },
      {
        heading: 'Contact',
        contact:
          'For questions about these terms, contact the moderators in the <link>Polycord Discord server</link>.',
      },
    ],
  },
  privacy: {
    lastUpdated: LAST_UPDATED,
    intro:
      'This policy covers the Polycord website and the Polycord Discord app. In this policy, “we,” “us,” and “our” refer to the individual who operates Polycord. We aim to collect only the information needed for the purposes described in this policy.',
    sections: [
      {
        heading: 'Information we collect',
        list: [
          'When you log in, Discord provides your account ID, username, display name, and avatar. We do not request or store your email address when you log in through Discord.',
          'When you create or edit your profile, we store the information you add, including your languages, proficiency, country or region, time zone, availability, bio, tags, card styling, and voice introduction.',
          'As you use Polycord, we record usage events, timestamps, and information about the action taken. See Analytics for details.',
          'We store saved profiles, blocks, reports, moderation records, notifications, preferences, and technical logs. We record IP addresses to prevent abuse.',
          'If you enable browser push notifications, we store the browser’s subscription address and delivery keys.',
          'If you have Supporter access, we record when it ends and the records described under Supporter purchases.',
        ],
      },
      {
        heading: 'Minors',
        paragraphs: [
          'Polycord is for people aged 13 or older who meet any higher minimum age where they live. We do not knowingly collect personal data from people below that age. If you believe an underage child has provided personal data, contact the moderators as described below. We will review the report and remove the account and personal data as appropriate.',
        ],
      },
      {
        heading: 'How we use your information',
        paragraphs: [
          'We use your information only for the following purposes and purposes related to them:',
        ],
        list: [
          'To provide our service, including showing profiles in Discovery, saved profiles, availability comparisons, and notifications.',
          'To provide Supporter to members who subscribe.',
          'To prevent abuse and use that violates the Terms.',
          'To measure how often members start and finish setting up a profile, save other members’ profiles, and use Discovery, bumps, and boosts, and to improve our service.',
        ],
      },
      {
        heading: 'Public profiles and notifications',
        paragraphs: [
          'Making a profile public allows it to appear in Discovery and makes it available through its public link, including to visitors who are logged out.',
          'Members who are logged in can view and copy the Discord username on a public profile. Logged-out visitors can do so only if you enable Allow guests to copy your username. You can choose whether to show your time zone in Settings or the profile editor and whether to show availability in the profile editor.',
          'Blocking hides your profiles from each other while both accounts are logged in. A profile that remains public is still accessible to visitors who are logged out.',
          'We can notify profile owners of views, shares, and Discord username copies. When a notification is sent, a profile owner with Supporter sees the display name and avatar of a member who was logged in and browsing by name. Browse profiles anonymously in Settings hides your name and avatar from these notifications. Activity while logged out is anonymous.',
        ],
      },
      {
        heading: 'Analytics',
        paragraphs: [
          'We record activity such as sign-ups, edits to your profile, visits to Discovery, and username copies. We record your account ID when you edit your profile and the site language when you sign up or log in. When you finish setting up your profile, we record your primary language and the number of languages you’re learning. When you edit it, we record the number of languages you’re learning. When we record a username copy for a profile owner, that event includes the owner’s Polycord account ID. We do not collect Discord message content for analytics.',
          'Turn off Share usage data in Settings to stop future analytics events linked to your account, including events recorded in the browser or on the server. This does not delete earlier events or prevent records needed for features, notifications, security, or billing. Logged-out events are recorded separately from your account preference.',
          'Discovery displays sponsored spots to visitors without Supporter. We host the images and count impressions and clicks in aggregate without identifying who saw or clicked each spot. Sponsors receive aggregate counts. Your browser contacts a sponsor’s site only if you follow its link.',
        ],
      },
      {
        heading: 'The Polycord Discord app',
        paragraphs: [
          'When you use a Polycord command, Discord sends the app your account details, where you used the command, and what you entered. The app uses your Discord ID to identify your public profile and respond. We do not retain the command data Discord sends.',
          'The /profile command posts a card with your public profile details where you used the command. It posts no profile card if your profile is private.',
        ],
      },
      {
        heading: 'Supporter purchases',
        paragraphs: [
          'Discord processes payments under its own privacy policy. We do not receive card or bank details.',
          'For server subscriptions, we record your Discord ID, whether you have the Supporter role, and the Discord purchase message ID and paid-through date for each purchase or renewal.',
          'For app subscriptions, we record your Discord ID, the subscription ID supplied by Discord, and when access ends. A refund removes that subscription record.',
          'We store these records under your Discord ID, including before you create a Polycord account, to apply Supporter access when you log in.',
        ],
      },
      {
        heading: 'Cookies and browser storage',
        paragraphs: [
          'We use cookies to keep you logged in, secure Discord login, and remember your language. Other preferences are stored with your account. Browser session storage keeps unsaved profile, settings, and onboarding drafts and your place in Discovery until you close the tab.',
        ],
      },
      {
        heading: 'How we share information',
        paragraphs: [
          'We may disclose information where required by law or to protect members’ safety. We do not sell personal data.',
          'Netlify and Supabase process your information in the United States. The other providers below may process it in the United States or other countries.',
          'We use the following third-party services to provide our service, and your information is sent to these providers:',
        ],
        list: [
          'Netlify: hosting of the website. It receives what you send to the website, your IP address, and browser information.',
          'Supabase: the database. It stores your account, profile, voice introduction, and the other records described in this policy.',
          'Discord: login, avatar images, Supporter payments, and the Polycord app. Discord receives your login requests, your IP address and browser information when avatars load, and the cards the app posts.',
          'bot-hosting.net: runs the Polycord app. It receives your Discord account details, where you used a command, and what you entered. It also keeps card images of public profiles, and deletes them when a profile is made private or deleted.',
          'Google Fonts: fonts for Discord card images. Our server sends the Japanese characters used on a card.',
          'Your browser’s push service: delivery of notifications if you enable them. It receives your push subscription and the notification delivery data.',
        ],
      },
      {
        heading: 'Data retention',
        paragraphs: [
          'Deleting your account removes your account, profile, settings, voice introduction, saved profiles, blocks, reports involving you, inbox notifications, boosts, and push subscriptions. It also ends your sessions.',
          'Analytics events, moderation actions, and abuse prevention logs are retained after their link to your account is removed. Those records can still contain event details, moderation notes, or IP addresses. Deletion does not remove rate-limit counters, your display name or avatar in notifications already delivered to other members, payment provider records, or backups.',
          'We retain Supporter role and purchase records and app subscription records under your Discord ID so any remaining paid access applies if you return. If a moderation restriction applies to your account, we retain your Discord ID and the restriction to enforce it.',
        ],
      },
      {
        heading: 'Export and deletion',
        paragraphs: [
          'In Settings, you can delete your account or download a JSON export of your account, complete profile, settings, voice introduction, saved profiles, blocks, submitted reports, inbox status, boosts, push registrations, Supporter records, and account activity. The export excludes other people’s private data and push delivery credentials.',
        ],
      },
      {
        heading: 'Your rights',
        paragraphs: ['Every user is entitled to the following:'],
        list: [
          'The right to access: you can request a copy of your personal data.',
          'The right to rectification: you can request that we correct information you believe is inaccurate.',
          'The right to erasure: you can request that we erase your personal data, under certain conditions.',
          'The right to object: you can object to how we use your personal data, under certain conditions.',
        ],
        contact:
          'If you make a request, we have one month to respond. To exercise any of these rights, send a support ticket in the <link>Polycord Discord server</link>.',
      },
      {
        heading: 'Security',
        paragraphs: [
          'Polycord uses HTTPS. Discord handles authentication. We do not receive your Discord password. We use the access token Discord provides to retrieve your account details during login and do not retain it.',
        ],
      },
      {
        heading: 'Contact',
        contact:
          'For questions or requests about your personal data, contact the moderators in the <link>Polycord Discord server</link>.',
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
          'We hide profiles used for dating, hookups, self-promotion, or solicitation, advertising, trading, selling, or buying sexual content or services, even if the profile contains no explicit material.',
        ],
      },
      {
        heading: 'Privacy and consent',
        paragraphs: [
          'Do not share another person’s private information without consent. Do not pressure other members to share contact details or send money. Share only information you are comfortable making public.',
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
          'Conduct prohibited by Discord’s Terms of Service or Community Guidelines is also prohibited on Polycord. We may refer violations to Discord.',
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
          'We may warn members, hide profiles, or suspend or ban accounts. Warnings appear in the member’s inbox. We may report serious safety issues, including threats to minors, to the relevant authorities.',
        ],
      },
      {
        heading: 'Contact',
        contact:
          'Contact the moderators in the <link>Polycord Discord server</link>.',
      },
    ],
  },
};

const ja: Record<LegalDocumentId, LegalDocumentContent> = {
  terms: {
    lastUpdated: LAST_UPDATED,
    intro:
      '本利用規約（以下「本規約」といいます。）は、PolycordのウェブサイトおよびDiscordアプリに適用されます。本規約は、利用者とPolycordを運営する個人（以下「運営者」といいます。）との間の契約です。ログインするか、公開プロフィールを閲覧した時点で、本規約に同意したものとみなします。',
    sections: [
      {
        heading: '利用資格',
        paragraphs: [
          'Polycordを利用できるのは13歳以上の方です。お住まいの国で、デジタルサービスの利用に本人が同意できる年齢がこれより高く定められている場合は、その年齢以上である必要があります。Discordでログインすることで、この年齢条件を満たしていることを確認したものとみなします。',
          'お住まいの地域の法律で未成年にあたる場合は、親権者などの法定代理人が本規約を確認し、同意する必要があります。',
          '団体を代表して利用する場合は、その団体に代わって本規約に同意する権限があることを確認したものとみなします。',
        ],
      },
      {
        heading: 'アカウントとDiscordログイン',
        paragraphs: [
          'PolycordへのログインにはDiscordを使用します。運営者がDiscordのパスワードを受け取ったり、保存したりすることはありません。Discordアカウントの安全管理と、Polycordアカウントで行われた行為については、利用者が責任を負います。',
          'Polycordアカウントは、設定からいつでも削除できます。削除すると、プロフィールはパートナー検索に表示されなくなり、すべてのログイン状態が解除されます。DiscordアカウントおよびPolycordとの連携は、Polycordアカウントとは別のものです。連携を解除するには、Discordのユーザー設定の「認証済みアプリ」からPolycordを削除してください。',
        ],
      },
      {
        heading: 'プロフィールと投稿内容',
        paragraphs: [
          'プロフィールに記入した内容の権利は、利用者に帰属します。プロフィールを公開した場合、運営者がパートナー検索および公開プロフィールのリンクで表示することを許諾したものとします。',
          'プロフィールには正確な情報を記入してください。他人の個人情報、違法なコンテンツ、コミュニティガイドラインで禁止されている内容は投稿しないでください。',
        ],
      },
      {
        heading: '禁止事項',
        paragraphs: ['利用者は、次の行為をしてはいけません。'],
        list: [
          '性的な内容やその他のNSFWコンテンツをプロフィールに掲載する行為',
          '言語パートナー探し以外の目的でパートナー検索を利用する行為（恋愛や出会いを目的とした利用、宣伝は禁止です）',
          '性的なコンテンツやサービスを勧誘、宣伝、取引、売買する行為、またはそれらを持ちかける目的でプロフィールを利用する行為',
          '違法なコンテンツや行為を投稿、リンク、要求する行為',
          '児童性的虐待コンテンツの共有、要求、宣伝、未成年者へのグルーミングや性的な勧誘、その他の児童に対する搾取や虐待',
          'ほかの利用者への嫌がらせ、脅迫、暴言',
          'スパム、詐欺、無関係なサービスの宣伝',
          '利用者のプロフィールやユーザー名を大量に収集、コピー、転載する行為',
          'スクリプトやボットを使ってバンプなどの機能を自動実行する行為、または利用回数の制限を回避する行為',
          'サービスの妨害、過度な負荷をかける行為、リバースエンジニアリングを試みる行為',
          '他人へのなりすましや、身元を偽る行為',
        ],
      },
      {
        heading: 'Discordの利用規約とガイドライン',
        paragraphs: [
          'Polycordの利用には、Discordのサービス利用規約とコミュニティガイドラインも適用されます。いずれかで禁止されている行為は、本規約の違反となります。',
        ],
      },
      {
        heading: '通報と違反への対応',
        paragraphs: [
          '違反を見つけた場合は、Polycordのプロフィールにある通報機能から通報してください。児童搾取の疑いがある場合は、プロフィールの通報機能を使うか、そのアカウントをDiscordに通報してください。',
          '運営者は、警告、プロフィールの非表示、アカウントの一時停止やBANを行うことがあります。また、違法な行為についてはDiscordや関係当局に報告することがあります。',
          '運営者は、可能な範囲で、警告は受信トレイに表示し、一時停止やBANはログイン時にお知らせします。',
        ],
      },
      {
        heading: 'サポーターと支払い',
        paragraphs: [
          '運営者は、サポーターをDiscordを通じて月額2.99米ドルで販売しています。登録は、PolycordのDiscordサーバー、またはDiscord内のPolycordアプリのストアから行えます。設定に記載されているサポーター特典を利用するのに必要な登録は、どちらか一つです。代金は、Discordが自社の規約に基づき、運営者に代わって受け取ります。このウェブサイトで支払いを受け付けることはなく、運営者がカード情報や銀行口座情報を受け取ることもありません。',
          'サポーターは、登録に使ったDiscordアカウントと連携しているPolycordアカウントに適用されます。Discordのユーザー設定の「サブスクリプション」で解約しない限り、毎月自動で更新されます。Polycordアカウントを削除しても、サブスクリプションは解約されません。',
          'サーバーで登録する場合は、PolycordのDiscordサーバーへの参加が必要です。サブスクリプションのロールが付与されている間はサポーター特典を利用できます。有料の購入または更新のたびに、支払日から1か月間の利用期間が付与されます。サーバーから退出した場合や退出させられた場合、ロールによる利用はできなくなりますが、支払い済みの期間が残っていれば、期限まで利用できます。退出する場合は、サブスクリプションが自動更新のままになっていないかDiscordで確認し、有効な場合はDiscordで解約してください。サーバーへの再参加によって、支払い済みの期間が増えることはありません。',
          'アプリで登録する場合、サーバーへの参加は必要ありません。解約した場合も、支払い済みの期間が終わるまで利用できます。Discordから返金された場合、そのサブスクリプションによる利用は終了します。',
          'サブスクリプションが設定に反映されない場合は、モデレーターにご連絡ください。サーバーで登録した場合は、Discordの請求履歴に表示されている購入日をお知らせください。無償で付与されたサポーター特典の有効期限は、設定で確認できます。',
        ],
      },
      {
        heading: 'サービスの変更と提供',
        paragraphs: [
          '運営者は、機能を変更、停止、削除することがあります。本規約に重要な変更を行う場合は、このページに表示する日付を更新します。',
        ],
      },
      {
        heading: '免責事項',
        paragraphs: [
          '運営者は、すべての利用者の本人確認や情報の確認を行っているわけではありません。個人情報を伝える前や、ほかの利用者と会う前には、慎重に判断してください。本サービスは現状有姿で提供され、いかなる保証もありません。法律で認められる範囲において、運営者は、本サービスの利用により生じた間接的または付随的な損害について責任を負いません。',
        ],
      },
      {
        heading: '権利侵害の申し立て',
        contact:
          'Polycord上のコンテンツが著作権などの権利を侵害していると思われる場合は、<link>PolycordのDiscordサーバー</link>でサポートチケットを送ってご連絡ください。対象のコンテンツ、掲載されているプロフィール、侵害されていると考える権利を明確にご記載ください。内容が不明確な場合は、対応が困難となります。運営者は、そのコンテンツを非表示または削除し、投稿した利用者に知らせることがあります。',
      },
      {
        heading: 'お問い合わせ',
        contact:
          '本規約に関するご質問は、<link>PolycordのDiscordサーバー</link>でモデレーターにご連絡ください。',
      },
    ],
  },
  privacy: {
    lastUpdated: LAST_UPDATED,
    intro:
      '本プライバシーポリシーは、PolycordのウェブサイトおよびDiscordアプリに適用されます。本ポリシーにおける「運営者」とは、Polycordを運営する個人をいいます。運営者は、本ポリシーに定める目的に必要な情報に限って収集するよう努めます。',
    sections: [
      {
        heading: '収集する情報',
        list: [
          'ログイン時に、DiscordからアカウントID、ユーザー名、表示名、アバターが提供されます。Discordでログインする際、運営者がメールアドレスを要求したり、保存したりすることはありません。',
          'プロフィールを作成または編集すると、言語、習熟度、国・地域、タイムゾーン、空き時間、自己紹介、タグ、カードのスタイル、ボイスイントロなど、追加した情報を保存します。',
          'Polycordの利用に伴い、利用イベント、日時、行った操作に関する情報を記録します。詳しくは「利用状況の分析」をご覧ください。',
          '保存したプロフィール、ブロック、通報、モデレーションの記録、通知、各種設定、技術的なログを保存します。不正利用を防止するため、IPアドレスを記録します。',
          'ブラウザのプッシュ通知を有効にした場合は、ブラウザの購読先アドレスと配信用の鍵を保存します。',
          'サポーター特典がある場合は、その終了日と、「サポーターの購入」に記載する記録を保存します。',
        ],
      },
      {
        heading: '未成年の方について',
        paragraphs: [
          'Polycordは、13歳以上で、かつお住まいの地域でより高い最低年齢が定められている場合はその年齢以上の方を対象としています。この年齢に満たない方の個人情報を、そうと知りながら収集することはありません。対象年齢に満たない子どもが個人情報を提供したと思われる場合は、下記の方法でモデレーターにご連絡ください。内容を確認したうえで、必要に応じてアカウントと個人情報を削除します。',
        ],
      },
      {
        heading: '利用目的',
        paragraphs: [
          '運営者は、以下の目的およびこれに関連する目的のためにのみ、収集した情報を利用します。',
        ],
        list: [
          '本サービスを提供するため（パートナー検索でのプロフィールの表示、プロフィールの保存、空き時間の比較、通知を含みます）',
          'サポーターに登録した利用者にサポーター特典を提供するため',
          '不正利用や利用規約に違反する利用を防止するため',
          'プロフィール設定の開始と完了、ほかの利用者のプロフィールの保存、パートナー検索・バンプ・ブーストの利用がどのくらいあるかを把握し、本サービスを改善するため',
        ],
      },
      {
        heading: '公開プロフィールと通知',
        paragraphs: [
          'プロフィールを公開すると、パートナー検索に表示されるようになり、共有リンクからも閲覧できます。ログインしていない人も閲覧できます。',
          'ログインしている利用者は、公開プロフィールのDiscordユーザー名を表示、コピーできます。ログインしていない人が表示、コピーできるのは、「ゲストにもユーザー名のコピーを許可」を有効にしている場合だけです。タイムゾーンを表示するかどうかは設定またはプロフィール編集画面で、空き時間を表示するかどうかはプロフィール編集画面で選べます。',
          'ブロックすると、双方がログインしている間は、お互いのプロフィールが表示されなくなります。公開されているプロフィールは、ログアウトした状態であれば引き続き閲覧できます。',
          'プロフィールの閲覧、共有、Discordユーザー名のコピーがあった場合、プロフィールの持ち主に通知することがあります。通知の送信時に持ち主がサポーターで、相手がログインしていて匿名での閲覧にしていない場合は、相手の表示名とアバターが持ち主に表示されます。設定の「匿名でプロフィールを閲覧」を有効にすると、これらの通知に名前とアバターは表示されません。ログアウト中の行動は匿名です。',
        ],
      },
      {
        heading: '利用状況の分析',
        paragraphs: [
          'アカウントの作成、プロフィールの編集、パートナー検索の閲覧、ユーザー名のコピーなどの利用状況を記録します。プロフィールを編集するとアカウントIDを、アカウントの作成やログインの際にはサイトの表示言語を記録します。プロフィール設定を完了すると、母語と学習言語の数を記録します。プロフィールを編集すると、学習言語の数を記録します。あるプロフィールのユーザー名がコピーされたことを記録する場合、その記録には持ち主のPolycordアカウントIDが含まれます。分析のためにDiscordのメッセージ内容を収集することはありません。',
          '設定の「利用状況を共有」をオフにすると、ブラウザやサーバーで記録されるものを含め、アカウントに紐づく分析イベントはそれ以降記録されません。過去に記録されたイベントは削除されません。また、機能、通知、セキュリティ、課金に必要な記録は引き続き保存されます。ログアウト中のイベントは、アカウントの設定とは別に記録されます。',
          'サポーター特典のない閲覧者には、パートナー検索にスポンサー枠を表示します。画像は運営者が配信し、表示回数とクリック数は、誰が見たか、クリックしたかを特定せずに集計します。スポンサーに提供するのは集計値のみです。ブラウザがスポンサーのサイトに接続するのは、リンクを開いた場合だけです。',
        ],
      },
      {
        heading: 'PolycordのDiscordアプリ',
        paragraphs: [
          'Polycordのコマンドを使うと、Discordからアプリに、アカウント情報、コマンドを使った場所、入力した内容が送信されます。アプリは、Discord IDを使って公開プロフィールを確認し、応答します。Discordから送信されたコマンドのデータは保存しません。',
          '/profileコマンドは、コマンドを使った場所に、公開プロフィールの内容を載せたカードを投稿します。プロフィールが非公開の場合、カードは投稿されません。',
        ],
      },
      {
        heading: 'サポーターの購入',
        paragraphs: [
          '支払いは、Discordのプライバシーポリシーに基づいてDiscordが処理します。運営者がカード情報や銀行口座情報を受け取ることはありません。',
          'サーバーで登録した場合は、Discord ID、サポーターのロールの有無、購入または更新ごとのDiscordの購入メッセージIDと支払い済み期間の終了日を記録します。',
          'アプリで登録した場合は、Discord ID、Discordから提供されるサブスクリプションID、利用の終了日を記録します。返金された場合、そのサブスクリプションの記録は削除されます。',
          'これらの記録は、ログイン時にサポーター特典を適用できるよう、Polycordアカウントの作成前の分も含め、Discord IDに紐づけて保存します。',
        ],
      },
      {
        heading: 'Cookieとブラウザの保存領域',
        paragraphs: [
          'Cookieは、ログイン状態の維持、Discordログインの保護、表示言語の記憶に使用します。その他の設定は、アカウントに保存されます。入力中で未保存のプロフィール、設定、初回登録の内容と、パートナー検索の表示位置は、タブを閉じるまでブラウザのセッションストレージに保存されます。',
        ],
      },
      {
        heading: '第三者への提供',
        paragraphs: [
          '法令で求められる場合や、利用者の安全を守るために必要な場合は、情報を開示することがあります。個人データを販売することはありません。',
          'NetlifyとSupabaseは、利用者の情報を米国で処理します。以下のその他の事業者は、米国またはその他の国で処理する場合があります。',
          '運営者は、本サービスの提供のために以下の第三者のサービスを利用しており、利用者の情報がこれらの事業者に送信されます。',
        ],
        list: [
          'Netlify：ウェブサイトのホスティング。ウェブサイトに送信した内容、IPアドレス、ブラウザの情報が送信されます。',
          'Supabase：データベース。アカウント、プロフィール、ボイスイントロ、その他本ポリシーに記載する記録を保存します。',
          'Discord：ログイン、アバター画像、サポーターの支払い、Polycordアプリ。ログインの情報、アバターの読み込み時のIPアドレスとブラウザの情報、アプリが投稿するカードが送信されます。',
          'bot-hosting.net：Polycordアプリの実行。Discordのアカウント情報、コマンドを使った場所、入力した内容が送信されます。公開プロフィールのカード画像を保存します。プロフィールが非公開になるか削除された場合、画像は削除されます。',
          'Google Fonts：Discordカード画像のフォント。カードで使う日本語の文字を運営者のサーバーから送信します。',
          'ブラウザのプッシュ通知サービス：通知を有効にした場合の配信。プッシュ通知の登録情報と配信に必要なデータが送信されます。',
        ],
      },
      {
        heading: 'データの保存期間',
        paragraphs: [
          'アカウントを削除すると、アカウント、プロフィール、設定、ボイスイントロ、保存したプロフィール、ブロック、本人が関わる通報、受信トレイの通知、ブースト、プッシュ通知の登録情報が削除され、すべてのログイン状態が解除されます。',
          '分析イベント、モデレーションの対応記録、不正利用防止のログは、アカウントとの紐づけを外して保存します。これらの記録には、イベントの詳細、モデレーションのメモ、IPアドレスが含まれる場合があります。利用回数の制限の記録、ほかの利用者に配信済みの通知にある表示名とアバター、決済事業者の記録、バックアップは削除されません。',
          'サポーターのロールと購入の記録、アプリのサブスクリプションの記録は、支払い済みの期間が残っている場合に再登録後も適用できるよう、Discord IDに紐づけて保存します。アカウントにモデレーションによる制限がある場合は、制限を適用し続けるため、Discord IDと制限内容を保存します。',
        ],
      },
      {
        heading: 'データのエクスポートと削除',
        paragraphs: [
          '設定から、アカウントの削除と、JSON形式でのデータのダウンロードができます。ダウンロードできるのは、アカウント情報、プロフィール全体、設定、ボイスイントロ、保存したプロフィール、ブロック、送信した通報、受信トレイの状態、ブースト、プッシュ通知の登録情報、サポーターの記録、アカウントの利用履歴です。他人の非公開データと、プッシュ通知の配信に使う認証情報は含まれません。',
        ],
      },
      {
        heading: '利用者の権利',
        paragraphs: ['利用者には、以下の権利があります。'],
        list: [
          '開示権：自身の個人データの写しを請求する権利',
          '訂正権：不正確だと考える情報の訂正を請求する権利',
          '削除権：一定の条件の下で、自身の個人データの削除を請求する権利',
          '異議申立権：一定の条件の下で、個人データの利用に異議を申し立てる権利',
        ],
        contact:
          'ご請求があった場合、運営者は1か月以内に対応します。これらの権利を行使する場合は、<link>PolycordのDiscordサーバー</link>でサポートチケットを送ってください。',
      },
      {
        heading: 'セキュリティ',
        paragraphs: [
          'Polycordは通信にHTTPSを使用しています。認証はDiscordが行うため、運営者がDiscordのパスワードを受け取ることはありません。Discordが発行するアクセストークンは、ログイン時のアカウント情報の取得に使用し、保存しません。',
        ],
      },
      {
        heading: 'お問い合わせ',
        contact:
          '個人データに関するご質問やご請求は、<link>PolycordのDiscordサーバー</link>でモデレーターにご連絡ください。',
      },
    ],
  },
  guidelines: {
    lastUpdated: LAST_UPDATED,
    intro:
      '本ガイドラインは、Polycordのプロフィールと、ほかのメンバーに対する行動に適用されます。Polycordの利用をきっかけにしたDiscordでのやり取りも対象です。',
    sections: [
      {
        heading: 'ほかのメンバーへの接し方',
        paragraphs: [
          '相手の意思や語学レベルを尊重してください。連絡をやめてほしいと言われた場合は、それ以上連絡しないでください。',
        ],
      },
      {
        heading: 'プロフィールの使い方',
        paragraphs: [
          'Polycordは、言語交換の相手を見つけるために利用してください。プロフィールと最初のメッセージは、言語学習に関する内容にしてください。',
          '恋愛や出会いを目的とした利用、自己宣伝、性的なコンテンツやサービスの勧誘・宣伝・取引・売買に使われているプロフィールは、露骨な内容が含まれていなくても非表示にします。',
        ],
      },
      {
        heading: 'プライバシーと同意',
        paragraphs: [
          '本人の同意なく、他人の個人情報を共有しないでください。ほかのメンバーに連絡先の交換や送金を迫らないでください。公開されても問題のない情報だけを共有しましょう。',
        ],
      },
      {
        heading: '禁止行為',
        paragraphs: ['次の行為は禁止です。'],
        list: [
          '嫌がらせ、ヘイトスピーチ、脅迫',
          'プロフィールへの性的な内容やその他のNSFWコンテンツの掲載',
          '性的なコンテンツやサービスの勧誘、宣伝、取引、売買',
          '児童性的虐待コンテンツ、グルーミング、未成年者への性的な勧誘、その他の児童への搾取や虐待',
          '違法なコンテンツの掲載や違法行為',
          '恋愛や出会いを目的とした利用など、言語学習と関係のない目的でのパートナー検索の利用',
          'スパム、詐欺、フィッシング、一方的な宣伝',
          '本人の同意のない個人情報の共有',
          'なりすまし、故意に誤解を招くプロフィール',
          '虚偽の通報、悪意のある通報、大量の通報',
          'スクリプトやボットによるバンプなどの自動実行、利用回数の制限の回避',
          'メンバーのプロフィールやユーザー名の大量収集',
          '別のアカウントを使った、制限、一時停止、BANの回避',
        ],
      },
      {
        heading: 'Discordの利用規約とガイドライン',
        paragraphs: [
          'Discordのサービス利用規約やコミュニティガイドラインで禁止されている行為は、Polycordでも禁止です。違反はDiscordに報告することがあります。',
        ],
      },
      {
        heading: '通報とブロック',
        paragraphs: [
          '通報は、プロフィールの通報機能から行ってください。通報したことが相手に伝わることはありません。児童搾取の疑いがある場合は、Polycordでプロフィールを通報するか、そのアカウントをDiscordに通報してください。',
          'ブロックはすぐに反映され、相手には通知されません。双方がログインしている間は、お互いのプロフィールが表示されなくなり、相手の行動に関する通知も受信トレイに届かなくなります。公開プロフィールは、ログインしていない状態であれば引き続き閲覧できます。',
        ],
      },
      {
        heading: '違反への対応',
        paragraphs: [
          '違反があった場合は、警告、プロフィールの非表示、アカウントの一時停止やBANを行うことがあります。警告は受信トレイに届きます。未成年者への脅威など、安全に関わる重大な問題は、関係当局に報告することがあります。',
        ],
      },
      {
        heading: 'お問い合わせ',
        contact:
          'ご不明な点は、<link>PolycordのDiscordサーバー</link>でモデレーターにご連絡ください。',
      },
    ],
  },
};

const documentsByLocale: Record<
  string,
  Record<LegalDocumentId, LegalDocumentContent>
> = { en, ja };

export const getLegalDocument = (locale: string, id: LegalDocumentId) =>
  documentsByLocale[locale][id];
