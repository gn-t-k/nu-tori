export const toRecordComponentName = (recordType: string): string =>
  `${recordType
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join("")}Record`;
