/**
 * The business facts every legal page needs, in one place.
 *
 * Supplied by the client 24 Sep 2026, verbatim. Two fields are still open and
 * both RENDER as [TODO] on the live page: `structure` and `effectiveDate`.
 */
export const LEGAL = {
  /* The LEGAL person, whoever appears on the PAN. */
  entity: 'Lotus Wellness and Lifestyle',
  tradeName: 'Lotus Wellness and Lifestyle',
  /* Lower case, as it reads inside a sentence. Deliberately EMPTY rather than
     guessed: while it is blank the terms page runs its opening sentence
     without naming a structure, which asserts nothing untrue. */
  structure: '',
  address: 'C-483 Nirman Nagar, Jaipur - 302019',
  phone: '9664044943',
  /** The same number, digits and + only, for the tel: href. */
  phoneHref: '+919664044943',
  email: 'Bindwithyoga@gmail.com',
  jurisdiction: 'Jaipur, Rajasthan',
  effectiveDate: '[TODO: effective date]',

  brand: 'Bindwithyoga',
  product: 'Free Live Prenatal Yoga Class',
} as const;

/** While false, the terms page omits the structure from its opening sentence
 *  rather than printing a guess or a placeholder inside a legal statement. */
export const LEGAL_STRUCTURE_KNOWN = LEGAL.structure.trim().length > 0;
