export const composeBlockedUrlPattern = (domain: string): string => `*://{*.}?${domain}:*/*`;
