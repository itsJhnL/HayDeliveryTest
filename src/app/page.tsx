import { DELIVERY_ZONES, STORE_PHONE, STORE_PHONE_HREF, formatFee } from "@/lib/delivery/rules";
import { DeliveryRequestForm } from "./_components/delivery-request-form";

/** "Up to 25 road miles", then "Over 25, up to 40 road miles", built from the rules. */
function distanceLabel(index: number): string {
  const { maxMiles } = DELIVERY_ZONES[index];
  if (index === 0) return `Up to ${maxMiles} road miles from the store`;
  return `Over ${DELIVERY_ZONES[index - 1].maxMiles}, up to ${maxMiles} road miles`;
}

export default function HomePage() {
  const lastZone = DELIVERY_ZONES[DELIVERY_ZONES.length - 1];

  return (
    <main className="mx-auto w-full max-w-md px-4 pt-6 pb-12">
      <header>
        <p className="font-semibold text-pine">Farmers Direct Hay and Feed</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">Request hay delivery</h1>
        <p className="mt-2 text-muted">
          Tell us where the hay is going and how much you need. You will see your delivery fee
          right away.
        </p>
      </header>

      <div className="mt-6">
        <DeliveryRequestForm />
      </div>

      <section aria-labelledby="rates-heading" className="mt-8">
        <h2 id="rates-heading" className="text-lg font-bold">
          Delivery fees and minimum orders
        </h2>
        <dl className="mt-3 divide-y divide-line border-y border-line">
          {DELIVERY_ZONES.map((zone, index) => (
            <div key={zone.zone} className="py-3">
              <dt className="flex items-baseline justify-between gap-3 font-semibold">
                <span>Zone {zone.zone}</span>
                <span>{formatFee(zone.feeCents)} per delivery</span>
              </dt>
              <dd className="mt-1 text-sm text-muted">
                {distanceLabel(index)}. Minimum {zone.minimumBales["3-string"]} three-string or{" "}
                {zone.minimumBales["2-string"]} two-string bales.
              </dd>
            </div>
          ))}
          <div className="py-3">
            <dt className="font-semibold">Over {lastZone.maxMiles} road miles</dt>
            <dd className="mt-1 text-sm text-muted">
              Call for a custom quote:{" "}
              <a href={STORE_PHONE_HREF} className="font-semibold whitespace-nowrap underline">
                {STORE_PHONE}
              </a>
            </dd>
          </div>
        </dl>
      </section>

      <footer className="mt-8 text-sm text-muted">
        Test project with sample ZIP codes and distances. This is not the store&apos;s live
        ordering page.
      </footer>
    </main>
  );
}
