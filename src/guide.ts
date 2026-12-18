// Checked against the linked Australian guidance on 18 December 2026.
export const guide: { topic: string; steps: string[]; links: { label: string; url: string }[] }[] = [
  {
    topic: 'Email accounts',
    steps: [
      'Open your email provider’s app or website directly. Change your password and turn on multi-factor authentication.',
      'Sign out unfamiliar devices. Remove any forwarding rules, recovery addresses or phone numbers you didn’t add.',
      'If someone took over your account, use ReportCyber to report the crime to police.',
    ],
    links: [
      {
        label: 'Recover an email account',
        url: 'https://www.cyber.gov.au/guidance/recover-from-email-and-online-account-compromise',
      },
      { label: 'ReportCyber', url: 'https://www.cyber.gov.au/submit-a-report?report_type=individual' },
    ],
  },
  {
    topic: 'Passwords',
    steps: [
      'Change the exposed password everywhere you used it. Start with your email and banking accounts.',
      'Use a different password for each account. A password manager can create and remember them for you.',
      'Turn on multi-factor authentication or set up a passkey where available.',
    ],
    links: [
      {
        label: 'Australian Cyber Security Centre password guide',
        url: 'https://www.cyber.gov.au/publication/personal-cyber-security-handbook/use-unique-and-strong-passwords-where-the-use-of-passkeys-is-unavailable',
      },
      {
        label: 'Moneysmart recovery steps',
        url: 'https://moneysmart.gov.au/check-and-report-scams/what-to-do-if-youve-been-scammed',
      },
    ],
  },
  {
    topic: 'Bank accounts',
    steps: [
      'Contact your bank immediately through its app or published number. If money has moved without your approval, ask the bank to freeze the account and stop the transfers.',
      'Change your banking password and PIN. Check your statements and report unfamiliar payments straight away.',
      'Keep a record of each call and reference number. Report any scam to Scamwatch.',
    ],
    links: [
      {
        label: 'OAIC breach advice',
        url: 'https://www.oaic.gov.au/privacy/your-privacy-rights/data-breaches/act-quickly-if-youre-affected-by-a-data-breach',
      },
      { label: 'Report to Scamwatch', url: 'https://www.scamwatch.gov.au/report-a-scam' },
    ],
  },
  {
    topic: 'Credit cards',
    steps: [
      'Call your card issuer immediately using the number on your card. Ask them to block the card and arrange a replacement if needed.',
      'Check recent charges and report any you didn’t authorise. Ask for a reference number and check again as pending payments appear.',
    ],
    links: [
      {
        label: 'Moneysmart transaction disputes',
        url: 'https://moneysmart.gov.au/banking/bank-transaction-problems',
      },
      {
        label: 'Scamwatch recovery advice',
        url: 'https://www.scamwatch.gov.au/stop-check-protect/what-to-do-if-youve-been-scammed',
      },
    ],
  },
  {
    topic: 'Driver licences',
    steps: [
      'Check whether the breach notice mentions your licence number, your card number or both.',
      'If both were exposed, arrange a replacement with your state or territory licensing authority. If only the licence number was exposed, ask the authority whether you need a new card.',
      'If you suspect identity theft, IDCARE can help you make a free recovery plan.',
    ],
    links: [
      {
        label: 'myGov state and territory contacts',
        url: 'https://my.gov.au/en/services/living-arrangements/experiencing-crime-and-other-risks-online/what-to-do-if-things-go-wrong-online/recover-from-identity-theft-or-a-data-breach/replace-stolen-identity-documents',
      },
      { label: 'Get help from IDCARE', url: 'https://www.idcare.org/get_help/individual-get-help-form' },
    ],
  },
  {
    topic: 'Passports',
    steps: [
      'Your Australian passport stays valid for travel if only its details were exposed. Check replacement options with the Australian Passport Office.',
      'If the passport itself is lost or stolen, report it immediately to the Passport Office or, overseas, your nearest Australian embassy or consulate. Reporting it cancels the passport.',
    ],
    links: [
      {
        label: 'Passport Office breach advice',
        url: 'https://www.passports.gov.au/help/data-breaches-and-scams',
      },
      {
        label: 'Report a lost or stolen passport',
        url: 'https://www.passports.gov.au/help/lost-and-stolen-passports',
      },
    ],
  },
  {
    topic: 'Medicare cards',
    steps: [
      'If your card details were exposed, request a replacement through Medicare in myGov or contact Services Australia. The replacement changes the issue number and expiry date.',
      'For a different Medicare card number, ask Services Australia about transferring to a new card.',
      'Check your myGov account history and linked services. Tell the affected service about any changes you didn’t make.',
    ],
    links: [
      {
        label: 'Services Australia card options',
        url: 'https://www.servicesaustralia.gov.au/how-you-can-protect-your-personal-information-after-data-breach?context=60271',
      },
      {
        label: 'Check myGov account access',
        url: 'https://my.gov.au/en/about/privacy-and-security/security/unauthorised-access-to-your-mygov-account',
      },
    ],
  },
  {
    topic: 'Tax file numbers',
    steps: [
      'Tell the Australian Taxation Office (ATO) as soon as you suspect someone else has access to your tax file number.',
      'If you suspect misuse, call the ATO Client Identity Support Centre on 1800 467 033. Ask about extra protection and monitoring for your account.',
    ],
    links: [
      {
        label: 'ATO tax file number support',
        url: 'https://www.ato.gov.au/individuals-and-families/tax-file-number/lost-or-stolen-tfn',
      },
    ],
  },
  {
    topic: 'Phone numbers',
    steps: [
      'Be wary of unexpected calls or texts that quote your personal details. Contact the organisation through a number you find independently.',
      'If your mobile suddenly loses service, contact your telco immediately. Ask it to check for an unauthorised transfer or SIM swap and reverse it or disable the new SIM.',
      'If someone took over your number, alert your bank straight away. The person controlling your number can receive your SMS security codes.',
    ],
    links: [
      {
        label: 'ACMA mobile number recovery',
        url: 'https://www.acma.gov.au/what-do-if-your-mobile-number-has-been-stolen',
      },
      { label: 'Report suspicious contact to Scamwatch', url: 'https://www.scamwatch.gov.au/report-a-scam' },
    ],
  },
]
