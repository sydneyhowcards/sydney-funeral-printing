export const AUSTRALIAN_COUNTRY = 'Australia' as const;

export const AUSTRALIAN_STATES = [
  { code: 'NSW', name: 'New South Wales (NSW)' },
  { code: 'VIC', name: 'Victoria (VIC)' },
  { code: 'QLD', name: 'Queensland (QLD)' },
  { code: 'WA', name: 'Western Australia (WA)' },
  { code: 'SA', name: 'South Australia (SA)' },
  { code: 'TAS', name: 'Tasmania (TAS)' },
  { code: 'ACT', name: 'Australian Capital Territory (ACT)' },
  { code: 'NT', name: 'Northern Territory (NT)' },
] as const;

export type AustralianStateCode = (typeof AUSTRALIAN_STATES)[number]['code'];

const STATE_CODE_SET = new Set<string>(AUSTRALIAN_STATES.map((s) => s.code));

export function isValidAustralianState(value: string): boolean {
  return STATE_CODE_SET.has(value.trim().toUpperCase());
}

export function isValidAustralianPostcode(value: string): boolean {
  return /^(0[289]\d{2}|[1-9]\d{3})$/.test(value.trim());
}

export function isValidAustralianPhone(value: string): boolean {
  const compact = value.trim().replace(/[\s\-().]/g, '');
  return (
    /^0[23478]\d{8}$/.test(compact) ||
    /^\+?610?[23478]\d{8}$/.test(compact) ||
    /^(?:1300|1800)\d{6}$/.test(compact) ||
    /^13\d{4}$/.test(compact)
  );
}
