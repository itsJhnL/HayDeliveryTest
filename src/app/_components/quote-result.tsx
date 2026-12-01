import {
  BALE_TYPE_IN_WORDS,
  STORE_PHONE,
  STORE_PHONE_HREF,
  formatFee,
  type BaleType,
  type DeliveryQuote,
} from "@/lib/delivery/rules";

type Order = { zip: string; baleType: BaleType; baleCount: number };

function StorePhoneLink() {
  return (
    <a href={STORE_PHONE_HREF} className="font-semibold whitespace-nowrap underline">
      {STORE_PHONE}
    </a>
  );
}

function bales(count: number, baleType?: BaleType): string {
  const noun = count === 1 ? "bale" : "bales";
  return baleType ? `${count} ${BALE_TYPE_IN_WORDS[baleType]} ${noun}` : `${count} ${noun}`;
}

/** The answer the customer came for: their fee, or why the order does not qualify yet. */
export function QuoteResult({ quote, order }: { quote: DeliveryQuote; order: Order }) {
  switch (quote.outcome) {
    case "qualified":
      return (
        <>
          <h2 className="text-2xl font-bold">Request sent</h2>
          <p className="mt-4 text-lg">
            Delivery fee
            <span className="block text-5xl font-bold tracking-tight text-pine">
              {formatFee(quote.feeCents)}
            </span>
          </p>
          <p className="mt-4">
            {bales(order.baleCount, order.baleType)} to ZIP {order.zip}, delivery Zone {quote.zone}.
          </p>
          <p className="mt-2 text-muted">
            We will call you to confirm the delivery day and take payment. Nothing is charged
            online.
          </p>
        </>
      );

    case "below_minimum":
      return (
        <>
          <h2 className="text-2xl font-bold">
            Add {bales(quote.balesShort)} to qualify for delivery
          </h2>
          <p className="mt-4">
            Delivery to ZIP {order.zip} (Zone {quote.zone}) needs at least{" "}
            {bales(quote.minimumBales, order.baleType)}. You asked for {order.baleCount}.
          </p>
          <p className="mt-2">
            With {bales(quote.minimumBales)} or more, the delivery fee is{" "}
            <strong>{formatFee(quote.feeCents)}</strong>.
          </p>
          <p className="mt-2 text-muted">
            Smaller orders can be picked up at the store with no minimum. We saved your request, so
            you can also call <StorePhoneLink /> and we will find it.
          </p>
        </>
      );

    case "custom_quote":
      return (
        <>
          <h2 className="text-2xl font-bold">
            Call for a custom quote: <StorePhoneLink />
          </h2>
          <p className="mt-4">
            ZIP {order.zip} is more than 40 road miles from the store, so delivery is priced by
            phone.
          </p>
          <p className="mt-2 text-muted">We saved your request, so the store has your details.</p>
        </>
      );

    case "unknown_zip":
      return (
        <>
          <h2 className="text-2xl font-bold">
            Call for a quote: <StorePhoneLink />
          </h2>
          <p className="mt-4">
            ZIP {order.zip} is not on our delivery list yet, so we cannot show a fee online.
          </p>
          <p className="mt-2 text-muted">We saved your request, so the store has your details.</p>
        </>
      );
  }
}
