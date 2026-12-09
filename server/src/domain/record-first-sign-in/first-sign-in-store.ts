export type FirstSignInStore = {
  exists: () => boolean;
  findStartedOn: () => string | undefined;
  findTimeZone: () => string | undefined;
  insert: (firstSignIn: {
    id: string;
    startedOn: string;
    signedInAt: Date;
    timeZone: string | undefined;
  }) => void;
  excludeFreeTrial: (firstSignInId: string) => void;
};
