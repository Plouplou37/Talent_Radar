// The partners of the hackathon. `logo`: a file of public/partners/ (an
// official logo, light enough for the dark interface); without one, the name
// is set as a wordmark.
export const PARTNERS = [
  {
    key: 'openai',
    name: 'OpenAI',
    wordmark: 'OpenAI',
    role: 'Hackathon partner',
    url: 'https://openai.com',
    logo: null,
  },
  {
    key: 'mollie',
    name: 'Mollie',
    wordmark: 'mollie',
    role: 'Payments',
    text: 'Scout Pro is paid through Mollie.',
    url: 'https://www.mollie.com',
    logo: null,
  },
];

export const partnerOf = key => PARTNERS.find(partner => partner.key === key);
