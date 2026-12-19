import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { Link } from "react-router-dom";
import type { PricingDuration } from "../config/pricing";
import { studioMapEmbedUrl } from "../config/site";
import { useLanguage } from "../context/LanguageContext";
import { registerBookingOpener } from "../lib/openCalBookingModal";
import { CalEmbed } from "./CalEmbed";

type BookingRequest = {
  duration?: PricingDuration;
};

type BookingModalContextValue = {
  openBooking: (duration?: PricingDuration) => void;
  closeBooking: () => void;
  isOpen: boolean;
};

const BookingModalContext = createContext<BookingModalContextValue | null>(
  null,
);

export function BookingModalProvider({ children }: { children: ReactNode }) {
  const { t, language } = useLanguage();
  const [request, setRequest] = useState<BookingRequest | null>(null);
  const [booked, setBooked] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);
  const backdropPressRef = useRef(false);
  const titleId = useId();
  const isOpen = request !== null;

  const openBooking = useCallback((duration?: PricingDuration) => {
    restoreFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    setBooked(false);
    setMapOpen(false);
    setRequest({ duration });
  }, []);

  const closeBooking = useCallback(() => {
    setRequest(null);
    setBooked(false);
    setMapOpen(false);
  }, []);

  useEffect(() => {
    registerBookingOpener(openBooking);
    return () => registerBookingOpener(null);
  }, [openBooking]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      if (!dialog.open) dialog.showModal();
      closeRef.current?.focus({ preventScroll: true });
      const previousOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = previousOverflow;
      };
    }

    if (dialog.open) dialog.close();
    restoreFocusRef.current?.focus({ preventScroll: true });
    restoreFocusRef.current = null;
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const dialog = dialogRef.current;
    if (!dialog) return;

    const onCancel = (event: Event) => {
      event.preventDefault();
      closeBooking();
    };
    dialog.addEventListener("cancel", onCancel);
    return () => dialog.removeEventListener("cancel", onCancel);
  }, [closeBooking, isOpen]);

  const onBackdropPointerDown = (event: ReactPointerEvent<HTMLDialogElement>) => {
    backdropPressRef.current = event.target === event.currentTarget;
  };

  const onBackdropPointerUp = (event: ReactPointerEvent<HTMLDialogElement>) => {
    const startedOutside = backdropPressRef.current;
    backdropPressRef.current = false;
    if (startedOutside && event.target === event.currentTarget) {
      closeBooking();
    }
  };

  return (
    <BookingModalContext.Provider value={{ openBooking, closeBooking, isOpen }}>
      {children}
      <dialog
        ref={dialogRef}
        className="psl-booking-dialog"
        aria-labelledby={titleId}
        aria-modal="true"
        lang={language === "es" ? "es" : "en"}
        onPointerDown={onBackdropPointerDown}
        onPointerUp={onBackdropPointerUp}
        onPointerCancel={() => {
          backdropPressRef.current = false;
        }}
      >
        {isOpen ? (
          <div className="psl-booking-dialog__panel">
            <div className="psl-booking-dialog__chrome">
              <h2 id={titleId} className="psl-booking-dialog__title">
                {t("booking.dialogTitle")}
              </h2>
              <button
                ref={closeRef}
                type="button"
                className="psl-booking-dialog__close"
                onClick={closeBooking}
              >
                {booked ? t("booking.closeDone") : t("booking.close")}
              </button>
            </div>
            <div className="psl-booking-dialog__body">
              <div className="psl-booking-dialog__intro">
                <p className="psl-copy psl-copy--small psl-booking-dialog__note">
                  {t("booking.dialogWelcome")}
                </p>
                <p className="psl-copy psl-copy--small psl-booking-dialog__access">
                  {t("booking.dialogAccess")}
                </p>
              </div>
              <div className="psl-booking-dialog__embed">
                <CalEmbed
                  duration={request?.duration}
                  onBooked={() => setBooked(true)}
                />
              </div>
              <div className="psl-booking-dialog__after">
                <p className="psl-copy psl-copy--small psl-booking-dialog__note">
                  {t("booking.dialogConfirmation")}
                </p>
                <details className="psl-booking-dialog__info">
                  <summary className="psl-textlink">
                    {t("booking.bookingInfo")}
                  </summary>
                  <p className="psl-copy psl-copy--small psl-booking-dialog__note">
                    {t("booking.dialogPhone")}
                  </p>
                </details>
                <p className="psl-copy psl-copy--small psl-booking-dialog__note">
                  {t("booking.dialogWallet")}
                </p>
                <Link
                  to="/member-card"
                  className="psl-textlink"
                  onClick={closeBooking}
                >
                  {t("booking.walletLink")}
                </Link>
                <details
                  className="psl-booking-dialog__map-disclosure"
                  open={mapOpen}
                  onToggle={(event) => {
                    setMapOpen(event.currentTarget.open);
                  }}
                >
                  <summary className="psl-textlink">
                    {t("booking.mapAction")}
                  </summary>
                  {mapOpen ? (
                    <div className="psl-booking-dialog__map">
                      <iframe
                        title={t("booking.mapTitle")}
                        src={studioMapEmbedUrl(language)}
                        width="100%"
                        height="240"
                        loading="lazy"
                        referrerPolicy="strict-origin-when-cross-origin"
                        allowFullScreen
                      />
                    </div>
                  ) : null}
                </details>
              </div>
            </div>
          </div>
        ) : null}
      </dialog>
    </BookingModalContext.Provider>
  );
}

export function useBookingModal() {
  const context = useContext(BookingModalContext);
  if (!context) {
    throw new Error("useBookingModal must be used within BookingModalProvider");
  }
  return context;
}
