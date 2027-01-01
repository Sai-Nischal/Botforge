export interface LegalSection {
  id: string;
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

export const EFFECTIVE_DATE = 'December 30, 2026';

export const PRIVACY_SECTIONS: LegalSection[] = [
  {
    id: 'introduction',
    heading: '1. Introduction & Scope',
    paragraphs: [
      'This Privacy Policy describes how BotCraft ("BotCraft", "we", "us", or "our"), available at https://botcraft.page, collects, uses, stores, processes, and protects information when you access our website, sign in with Google or email/password, configure business profiles, connect Telegram bots, or interact with services hosted on our domain (collectively, the "Service").',
      'By accessing or using BotCraft, or by signing in using Google OAuth or email and password authentication, you acknowledge that you have read and understood the practices described in this Privacy Policy. If you are using BotCraft on behalf of a business or organization, you confirm that you are authorized to provide business information and configure customer-facing Telegram bots on its behalf. For any privacy or support inquiries, you may contact the application developer at sainischal04@gmail.com.',
    ],
  },
  {
    id: 'google-oauth-data',
    heading: '2. Google User Data, Scopes & Limited Use Disclosure',
    paragraphs: [
      'When you choose "Continue with Google," authentication is handled through Supabase Auth using Google OAuth 2.0. BotCraft requests only standard identity scopes (openid, email, and profile) to obtain your email address, display name, and unique user identifier. BotCraft does not request access to your Gmail messages, Google Drive files, Google Calendar, Contacts, or any restricted Google Workspace data.',
      'BotCraft’s use and transfer of information received from Google APIs adheres strictly to the Google API Services User Data Policy, including the Limited Use requirements, and the Google APIs Terms of Service:',
    ],
    bullets: [
      'Authentication & Workspace Isolation: We use your Google email address, display name, and provider ID solely to create and authenticate your BotCraft account, display your session identity in the dashboard, and enforce multi-tenant isolation for your business profiles and Telegram bots.',
      'Google Places & Gemini APIs (User-Initiated Only): When you explicitly search for a business in the onboarding map or click to generate draft FAQs, BotCraft calls Google Places API (New) for public business metadata (name, address, phone, hours, website) and Google Gemini API to generate text-only business FAQ drafts. BotCraft does not perform image or video generation and strictly prohibits any use of Google APIs for AI-generated Non-Consensual Intimate Imagery (NCII) or harmful content.',
      'No Sale or Advertising Use: We never sell, rent, lease, or trade Google user data to third parties, data brokers, or advertising networks.',
      'No Model Training: We do not use Google user data or OAuth profile data to train generalized artificial intelligence or machine learning models.',
      'Restricted Human Access: Human access to Google user data does not occur unless strictly necessary for security investigation, legal compliance, or explicit user-requested technical support.',
    ],
  },
  {
    id: 'information-we-collect',
    heading: '3. Categories of Information We Collect',
    paragraphs: [
      'Depending on how you interact with BotCraft, we collect and process the following categories of data:',
    ],
    bullets: [
      'Account & Authentication Records: Email address, display name, authentication provider ("google" or "password"), Supabase user ID, and session tokens required to keep you signed in and enforce row-level access controls.',
      'Business Profile Information: Business name, business category, operating hours, opening and closing times, phone number, physical street address, website URL, service catalog and pricing entries, additional business notes, and custom bot welcome messages you enter or import via Google Places autofill.',
      'Knowledge Base & FAQ Data: Draft and edited question-and-answer pairs, hit counts, and FAQ matching metadata associated with each business profile.',
      'Telegram Bot Configuration & Credentials: Telegram bot usernames (handles), verification tokens, webhook configuration status, Telegram owner/manager chat identifiers, and Telegram bot tokens (which are encrypted at rest using AES-256-GCM before storage).',
      'Customer Query Logs & Callback Leads: Incoming Telegram customer questions, matched FAQ identifiers, cosine-similarity confidence scores, timestamps, source channel ("telegram", "simulator", or "button"), and—only when optional callback lead capture is enabled and a Telegram user explicitly confirms—the customer’s name, phone number, preferred callback window, and inquiry note.',
      'Browser Storage Preferences: Local browser storage keys (such as theme selection "light" or "midnight", active workspace business selection, and temporary OAuth redirect destination state in sessionStorage) used strictly for interface continuity.',
    ],
  },
  {
    id: 'how-we-use',
    heading: '4. How We Use Information',
    paragraphs: [
      'We process the information described above strictly for legitimate operational and product purposes:',
    ],
    bullets: [
      'To authenticate your identity, manage user sessions, and enforce multi-tenant isolation so only you can view or modify your businesses, bots, and leads.',
      'To generate initial FAQ drafts using Gemini only when you explicitly submit a business profile for FAQ generation or URL/Places autofill.',
      'To deliver automated FAQ responses on your connected Telegram bot using deterministic, in-memory cosine-similarity matching—without forwarding end-user Telegram chat messages to third-party generative AI APIs.',
      'To register and verify Telegram webhooks, route callback notifications to your paired Telegram alert chat, and display query analytics and leads in your dashboard.',
      'To monitor service health, prevent abuse, enforce rate limits and webhook signature verification, and diagnose technical errors.',
    ],
  },
  {
    id: 'third-party-processors',
    heading: '5. Infrastructure & Third-Party Service Providers',
    paragraphs: [
      'BotCraft relies on specialized infrastructure providers to operate reliably. Each provider processes data only to the extent required to perform its technical role:',
    ],
    bullets: [
      'Supabase: Provides user authentication (email/password and Google OAuth) and PostgreSQL database storage protected by Row-Level Security (RLS).',
      'Cloudflare Pages & Pages Functions: Hosts the web application and serverless API endpoints over HTTPS.',
      'Google Cloud / Google APIs: Provides OAuth 2.0 sign-in, optional Google Maps / Places API (New) business address autofill when used in onboarding, and optional Gemini API FAQ drafting.',
      'Telegram Bot API: Delivers messages between your customers and your connected Telegram bot via HTTPS webhooks verified with Telegram secret tokens.',
    ],
  },
  {
    id: 'security-measures',
    heading: '6. Data Security & Encryption',
    paragraphs: [
      'We implement technical and organizational safeguards designed to protect your account and business data against unauthorized access, alteration, disclosure, or destruction:',
    ],
    bullets: [
      'Encryption at Rest & in Transit: All traffic between your browser, Cloudflare Pages, Supabase, and Telegram occurs over HTTPS/TLS. Sensitive Telegram bot tokens are encrypted server-side using AES-256-GCM authenticated encryption.',
      'Server-Side Secret Isolation: Database service-role keys, Telegram manager bot tokens, and Gemini API keys remain strictly in server-side runtime bindings and are never exposed to client browsers.',
      'Workspace Access Controls: Database queries and API routes verify authenticated Supabase user tokens (JWTs) and scope business, bot, FAQ, query-log, and lead records to the owning user ID.',
      'Webhook Verification: Incoming Telegram webhook requests are validated using secret header checks before processing updates.',
    ],
  },
  {
    id: 'retention-deletion',
    heading: '7. Data Retention & Deletion',
    paragraphs: [
      'We retain your account information, business profiles, FAQs, and lead records for as long as your account remains active or as needed to operate your connected Telegram bots. Temporary onboarding and verification states (such as short-lived Telegram verification links) expire automatically after their configured validity window.',
      'You may update or delete individual FAQs, customer leads, or business details directly within the BotCraft Dashboard at any time. To request complete deletion of your account and all associated Google sign-in and workspace records, email sainischal04@gmail.com from your registered email address. Upon verified request, we will permanently delete your account records from active systems within 30 days, subject to any legally required retention.',
    ],
  },
  {
    id: 'your-rights',
    heading: '8. Your Privacy Rights & Choices',
    paragraphs: [
      'Depending on your jurisdiction (including under the GDPR, UK GDPR, CCPA/CPRA, or India’s DPDP Act), you may have rights to access, correct, export, restrict, or delete personal information we hold about you, as well as to withdraw consent where processing is based on consent.',
      'If you signed in with Google, you may also revoke BotCraft’s access to your Google account at any time via your Google Account Permissions settings. Revoking access prevents future Google sign-ins until you re-authorize.',
    ],
  },
  {
    id: 'cookies-storage',
    heading: '9. Cookies, Local Storage & Session Storage',
    paragraphs: [
      'BotCraft does not run third-party advertising trackers or cross-site behavioral profiling cookies. We use standard browser storage mechanisms strictly for essential functionality:',
    ],
    bullets: [
      'Supabase Auth Session Storage: Stores your authentication session token locally so you remain signed in across page reloads and API requests.',
      'UI Preferences: Stores your selected light/dark theme ("botcraft_theme") and active dashboard business ID ("botcraft_active_biz_v1").',
      'OAuth Redirect State: Temporarily stores your intended post-login destination ("botcraft_oauth_dest") in sessionStorage during Google OAuth sign-in and clears it immediately afterward.',
    ],
  },
  {
    id: 'children-transfers',
    heading: '10. Children’s Privacy & International Transfers',
    paragraphs: [
      'BotCraft is a business software platform intended for individuals 18 years of age or older (or the age of legal majority in your jurisdiction). We do not knowingly collect personal information from children under 13 (or under 16 where required by local law).',
      'Because BotCraft uses globally distributed cloud infrastructure (such as Cloudflare, Supabase, and Google Cloud), your data may be processed in jurisdictions outside your country of residence with appropriate contractual and technical safeguards.',
    ],
  },
  {
    id: 'policy-changes',
    heading: '11. Changes to This Policy & Contact',
    paragraphs: [
      'We may update this Privacy Policy periodically to reflect improvements to BotCraft, changes in third-party integrations, or updated legal requirements. When we make material changes, we will update the Effective Date at the top of this page.',
      'If you have questions about this Privacy Policy, your Google user data, or deletion requests, please contact the developer at sainischal04@gmail.com or via the contact links in the BotCraft footer.',
    ],
  },
];

export const TERMS_SECTIONS: LegalSection[] = [
  {
    id: 'acceptance',
    heading: '1. Acceptance of Terms & Binding Agreement',
    paragraphs: [
      'These Terms of Service ("Terms") constitute a legally binding agreement between you ("User", "Customer", or "you") and BotCraft ("BotCraft", "we", "us", or "our") governing your access to and use of the BotCraft website, dashboard, onboarding wizard, API endpoints, and Telegram FAQ bot management tools (collectively, the "Service").',
      'By accessing the Service, clicking "Sign up", clicking "Continue with Google", creating a business profile, or connecting a Telegram bot, you confirm that you have read, understood, and agree to be bound by these Terms and our Privacy Policy. If you are entering into these Terms on behalf of a company, shop, clinic, or other legal entity, you represent and warrant that you have full legal authority to bind that entity. If you do not agree to these Terms, you must not access or use the Service.',
    ],
  },
  {
    id: 'definitions',
    heading: '2. Key Definitions',
    paragraphs: ['For clarity throughout these Terms, the following definitions apply:'],
    bullets: [
      '"Account" means a registered user profile authenticated via email/password or Google OAuth through Supabase Auth.',
      '"Business Profile" means the business metadata, hours, contact details, location, services, pricing, and welcome copy configured by you in BotCraft.',
      '"Connected Bot" means any Telegram bot created, verified, or linked by you through Telegram’s Managed Bots flow or webhook configuration.',
      '"Customer Data" means all Business Profiles, FAQ entries, uploaded or generated text, query logs, and end-user callback leads submitted or managed under your Account.',
      '"End User" means any third-party customer or visitor who interacts with your Connected Bot on Telegram or via the live FAQ simulator.',
    ],
  },
  {
    id: 'eligibility',
    heading: '3. Eligibility & Authority',
    paragraphs: [
      'You must be at least 18 years old (or the age of majority in your jurisdiction) and capable of forming a binding contract to use BotCraft. You may not use the Service if you are prohibited from receiving software or cloud services under applicable export-control, sanctions, or local laws.',
    ],
  },
  {
    id: 'service-description',
    heading: '4. Description of the Service & License Grant',
    paragraphs: [
      'BotCraft is a Software-as-a-Service (SaaS) platform that enables businesses to create business profiles, draft FAQ knowledge bases (including optional AI-assisted drafting and Google Places autofill), connect Telegram bots via HTTPS webhooks, respond to customer queries using local cosine-similarity matching, track FAQ analytics, and optionally collect customer callback requests.',
      'Subject to your ongoing compliance with these Terms, BotCraft grants you a limited, non-exclusive, non-transferable, non-sublicensable, revocable right to access and use the Service for your internal business operations. This is a right of access to a cloud-hosted service, not a sale of software source code or underlying intellectual property.',
    ],
  },
  {
    id: 'accounts-security',
    heading: '5. Account Registration, Credentials & Security',
    paragraphs: [
      'To access protected features such as the Onboarding Wizard, Dashboard, and bot webhook management, you must register an Account. You agree to:',
    ],
    bullets: [
      'Provide truthful, current, and complete registration information and maintain its accuracy.',
      'Keep your password, session tokens, Telegram verification deep-links, and alert pairing links strictly confidential. Verification links grant bot ownership linkage and must never be shared publicly.',
      'Accept responsibility for all activities occurring under your Account, whether authorized by you or performed by your staff or representatives.',
      'Notify us promptly if you suspect unauthorized access to your Account or Connected Bot.',
    ],
  },
  {
    id: 'telegram-compliance',
    heading: '6. Telegram Bot Ownership & Third-Party Platform Compliance',
    paragraphs: [
      'BotCraft interacts with the Telegram Bot API and Telegram’s Managed Bots mechanism. When connecting a bot through BotCraft, you represent and warrant that:',
    ],
    bullets: [
      'You are the rightful owner or authorized administrator of every Telegram bot username and Telegram account used to confirm bot creation or webhook registration.',
      'Your Connected Bot’s name, description, commands, quick-reply buttons, and automated responses comply at all times with Telegram’s Terms of Service, Bot Developer Terms, and applicable privacy and anti-spam laws.',
      'You understand that BotCraft registers webhooks on your chosen domain and encrypts bot credentials at rest, and that only one webhook endpoint may actively receive updates for a given Telegram bot at a time.',
    ],
  },
  {
    id: 'acceptable-use',
    heading: '7. Acceptable Use & Prohibited Conduct',
    paragraphs: [
      'You agree not to misuse the Service or assist any third party in doing so. BotCraft is strictly a text-based customer FAQ and callback automation platform for legitimate businesses and complies with the Google APIs Terms of Service. Prohibited activities include, without limitation:',
    ],
    bullets: [
      'Using BotCraft, Connected Bots, or any integrated Google APIs to generate, distribute, or facilitate AI-generated Non-Consensual Intimate Imagery (NCII), sexually explicit material, or abusive media.',
      'Using BotCraft or any Connected Bot to transmit unlawful, fraudulent, defamatory, harassing, hateful, obscene, or misleading content.',
      'Sending unsolicited bulk messages, spam, phishing links, malware, or deceptive commercial solicitations through Telegram.',
      'Collecting sensitive regulated personal data (such as payment card numbers, government ID numbers, or protected health diagnoses) through free-form FAQ or callback prompts without appropriate legal basis and safeguards.',
      'Reverse engineering, decompiling, disassembling, scraping, or attempting to derive the source code, matching algorithms, or non-public APIs of the Service (except where expressly permitted by applicable open-source licenses or mandatory law).',
      'Bypassing, probing, or attempting to defeat authentication checks, Row-Level Security policies, Telegram webhook secret headers, rate limits, or multi-tenant workspace isolation.',
      'Using automated bots or excessive concurrent requests to overload BotCraft’s API routes, AI generation endpoints, or third-party provider quotas.',
    ],
  },
  {
    id: 'ai-generated-content',
    heading: '8. AI-Drafted FAQs & Accuracy of Business Information',
    paragraphs: [
      'BotCraft may offer optional AI-assisted FAQ generation and Google Places business autofill to help you draft initial profiles and answers quickly. Because automated outputs can occasionally be incomplete, outdated, or inaccurate:',
    ],
    bullets: [
      'You are solely responsible for reviewing, editing, and verifying all business hours, service pricing, phone numbers, addresses, policies, and FAQ answers before activating or sharing your Telegram bot with customers.',
      'BotCraft makes no warranty that AI-generated FAQ drafts or autofilled business details are error-free, legally compliant, or suitable for regulated professions (such as medical, dental, legal, or financial advice).',
      'Live Telegram customer replies use deterministic similarity matching against your approved FAQ entries; if no entry meets the match threshold, your bot falls back gracefully according to your configured settings.',
    ],
  },
  {
    id: 'customer-data-ip',
    heading: '9. Customer Data Ownership & Intellectual Property',
    paragraphs: [
      'You retain all right, title, and interest in and to your Customer Data, including your business branding, service lists, custom FAQs, and end-user lead submissions. You grant BotCraft a limited, worldwide, royalty-free license to host, store, copy, process, transmit, and display your Customer Data solely as necessary to provide, maintain, and secure the Service.',
      'BotCraft and its licensors retain all right, title, and interest in and to the Service, including the website design, user interface, software code, matching logic, trademarks, logos, and documentation. If you submit feedback, suggestions, or feature requests, we may use them without restriction or obligation to you.',
    ],
  },
  {
    id: 'leads-end-user-privacy',
    heading: '10. End-User Privacy & Callback Lead Compliance',
    paragraphs: [
      'If you enable the Leads / Callback feature on your Connected Bot, you act as the data controller for customer contact details submitted to your business. You agree to:',
    ],
    bullets: [
      'Clearly inform your customers how you will use their phone numbers or callback requests and respond only for legitimate customer-service purposes.',
      'Obtain any consents and maintain any privacy notices required under applicable telecommunications, marketing, and data-protection laws in your region.',
      'Delete test or outdated leads promptly when no longer needed.',
    ],
  },
  {
    id: 'fees-plans',
    heading: '11. Plans, Usage Limits, Fees & Taxes',
    paragraphs: [
      'Access to core features of BotCraft may currently be provided free of charge or under usage quotas designed to prevent abuse of third-party APIs (such as AI FAQ generation and Google Maps/Places lookups).',
      'If BotCraft introduces paid subscription tiers, usage-based overages, or commercial plans in the future, applicable pricing, billing cycles, renewal terms, and tax obligations will be disclosed clearly prior to purchase. No recurring charges will be billed without your express authorization.',
    ],
  },
  {
    id: 'third-party-services',
    heading: '12. Third-Party Services & External Dependencies',
    paragraphs: [
      'The Service depends on third-party infrastructure and APIs—including Telegram, Supabase, Google (OAuth, Maps/Places, Gemini), and Cloudflare. BotCraft does not control these third-party platforms and is not responsible for their availability, rate limits, policy changes, API deprecations, or service interruptions. Your use of third-party services remains subject to their respective terms and privacy policies.',
    ],
  },
  {
    id: 'modifications-availability',
    heading: '13. Service Availability, Maintenance & Modifications',
    paragraphs: [
      'We strive to keep BotCraft fast and reliable, but we do not guarantee uninterrupted, error-free operation. We may perform scheduled or emergency maintenance, modify features, adjust rate limits, or deprecate legacy capabilities at any time, and we will make reasonable efforts to minimize disruption to active bots.',
    ],
  },
  {
    id: 'suspension-termination',
    heading: '14. Suspension & Termination',
    paragraphs: [
      'You may stop using BotCraft at any time, disconnect your Telegram bot webhooks from the Dashboard, or request deletion of your Account. We reserve the right to suspend or terminate your access immediately, with or without prior notice, if we reasonably believe that:',
    ],
    bullets: [
      'You have materially breached these Terms or our Acceptable Use rules.',
      'Your Account or Connected Bot poses a security risk, generates abusive traffic, or violates Telegram or Google policies.',
      'Continued operation would expose BotCraft or other users to legal liability or regulatory non-compliance.',
    ],
  },
  {
    id: 'disclaimers',
    heading: '15. Disclaimer of Warranties',
    paragraphs: [
      'TO THE MAXIMUM EXTENT PERMITTED BY APPLICABLE LAW, THE SERVICE, INCLUDING ALL SOFTWARE, AI-GENERATED FAQ DRAFTS, PLACE AUTOFILL DATA, MATCHING OUTPUTS, AND WEBHOOK INTEGRATIONS, IS PROVIDED ON AN "AS IS" AND "AS AVAILABLE" BASIS WITHOUT WARRANTIES OF ANY KIND, WHETHER EXPRESS, IMPLIED, STATUTORY, OR OTHERWISE.',
      'BOTCRAFT EXPRESSLY DISCLAIMS ALL IMPLIED WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, TITLE, NON-INFRINGEMENT, ACCURACY, AND QUIET ENJOYMENT. NO ADVICE OR INFORMATION OBTAINED THROUGH THE SERVICE CREATES ANY WARRANTY NOT EXPRESSLY STATED IN THESE TERMS.',
    ],
  },
  {
    id: 'limitation-liability',
    heading: '16. Limitation of Liability',
    paragraphs: [
      'TO THE MAXIMUM EXTENT PERMITTED BY APPLICABLE LAW, IN NO EVENT SHALL BOTCRAFT OR ITS DEVELOPERS, AFFILIATES, OR SUPPLIERS BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, EXEMPLARY, OR PUNITIVE DAMAGES, OR FOR ANY LOSS OF PROFITS, REVENUE, BUSINESS OPPORTUNITIES, GOODWILL, OR DATA, ARISING OUT OF OR RELATED TO YOUR USE OF OR INABILITY TO USE THE SERVICE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGES.',
      'TO THE EXTENT LIABILITY CANNOT BE EXCLUDED UNDER APPLICABLE LAW, BOTCRAFT’S TOTAL AGGREGATE LIABILITY FOR ALL CLAIMS ARISING OUT OF OR RELATING TO THESE TERMS OR THE SERVICE SHALL NOT EXCEED THE GREATER OF (A) THE TOTAL AMOUNTS PAID BY YOU TO BOTCRAFT FOR THE SERVICE IN THE TWELVE (12) MONTHS PRECEDING THE EVENT GIVING RISE TO LIABILITY, OR (B) ONE HUNDRED U.S. DOLLARS ($100).',
    ],
  },
  {
    id: 'indemnification',
    heading: '17. Indemnification',
    paragraphs: [
      'You agree to defend, indemnify, and hold harmless BotCraft and its developers, contributors, and service providers from and against any claims, damages, losses, liabilities, fines, and reasonable legal expenses arising out of or related to: (a) your Customer Data or published FAQ responses; (b) your Connected Bot’s interactions with End Users; (c) your breach of these Terms; or (d) your violation of any applicable law or third-party rights (including Telegram or Google platform rules).',
    ],
  },
  {
    id: 'force-majeure',
    heading: '18. Force Majeure',
    paragraphs: [
      'BotCraft shall not be liable for any failure or delay in performance resulting from causes beyond our reasonable control, including natural disasters, acts of government, war, civil unrest, labor disputes, internet backbone failures, DNS disruptions, power outages, or outages affecting Cloudflare, Supabase, Google, or Telegram.',
    ],
  },
  {
    id: 'governing-law-disputes',
    heading: '19. Governing Law & Dispute Resolution',
    paragraphs: [
      'Before initiating any formal legal proceeding, you agree to first contact us and attempt in good faith to resolve any dispute informally within thirty (30) days. These Terms and any disputes arising out of them shall be governed by and construed in accordance with applicable laws, without regard to conflict-of-law principles, except where mandatory local consumer protection laws require otherwise.',
    ],
  },
  {
    id: 'general-changes',
    heading: '20. Changes to Terms, Severability & Entire Agreement',
    paragraphs: [
      'We may revise these Terms from time to time. When we update them, we will revise the Effective Date at the top of this page. Your continued use of BotCraft after updated Terms become effective constitutes your acceptance of the revised Terms.',
      'If any provision of these Terms is held invalid or unenforceable, that provision will be enforced to the maximum extent permissible and the remaining provisions will remain in full force and effect. Failure to enforce any right or provision does not constitute a waiver. These Terms, together with our Privacy Policy, constitute the entire agreement between you and BotCraft regarding the Service.',
    ],
  },
];
