import { isPlainText } from "../is-plain-text";

export const isShopName = (name: string): boolean => isPlainText(name, maximumLength);

const maximumLength = 40;
