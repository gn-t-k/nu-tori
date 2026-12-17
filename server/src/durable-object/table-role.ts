export type TableRole =
  | { readonly role: "source" }
  | { readonly role: "derived"; readonly rebuiltWhen: string }
  | { readonly role: "compatibility"; readonly removableWhen: string }
  | { readonly role: "secret" };
