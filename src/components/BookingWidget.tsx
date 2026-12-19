import { nativeBookingEnabled } from "../config/nativeBooking";
import type { PricingDuration } from "../config/pricing";
import { CalEmbed } from "./CalEmbed";
import { NativeBooking } from "./NativeBooking";

export function BookingWidget(props: { duration?: PricingDuration; onBooked?: () => void }) {
  return nativeBookingEnabled ? <NativeBooking {...props} /> : <CalEmbed {...props} />;
}
