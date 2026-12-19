type OpenRetreatEnquiry = (opener?: HTMLElement | null) => void;

let openImpl: OpenRetreatEnquiry | null = null;

export function registerRetreatEnquiryOpener(open: OpenRetreatEnquiry | null) {
  openImpl = open;
}

export function openRetreatEnquiry(opener?: HTMLElement | null): boolean {
  if (!openImpl) return false;
  openImpl(opener);
  return true;
}
