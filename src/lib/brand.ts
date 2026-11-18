/** The product name and root domain. Change here to rename the product everywhere. */
export const BRAND = {
  name: "Kore",
  tagline: "The operating system for your school",
  rootDomain: process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "getkore.co",
} as const;
