export const nativeBookingEnabled = import.meta.env.VITE_PLUMA_NATIVE_BOOKING === "true";

export const nativeBookingEndpoint =
  import.meta.env.VITE_PLUMA_NATIVE_BOOKING_URL ||
  "https://pluma-wallet-studio-pilot.pluma-life.workers.dev/public-booking/v1";
