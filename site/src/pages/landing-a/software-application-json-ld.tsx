import { JsonScript } from "./json-script";
import { subscriptionPrices } from "../../subscription-prices";

export const SoftwareApplicationJsonLd = () => (
  <JsonScript type="application/ld+json" value={softwareApplication} />
);

const subscriptionOffer = (name: string, priceYen: number, billingDuration: string) => ({
  "@type": "Offer",
  name,
  price: String(priceYen),
  priceCurrency: "JPY",
  priceSpecification: {
    "@type": "UnitPriceSpecification",
    price: String(priceYen),
    priceCurrency: "JPY",
    billingDuration,
  },
});

const softwareApplication = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "nu-tori",
  operatingSystem: "iOS",
  applicationCategory: "HealthApplication",
  offers: [
    subscriptionOffer("月額", subscriptionPrices.monthlyYen, "P1M"),
    subscriptionOffer("年額", subscriptionPrices.yearlyYen, "P1Y"),
  ],
};
