import { LineIcon } from "./LineIcon";

type IconProps = { className?: string };

export function OldTownIcon({ className }: IconProps) {
  return <LineIcon name="MapPin" className={className} />;
}

export function NoWaitIcon({ className }: IconProps) {
  return <LineIcon name="Clock" className={className} />;
}

export function MasseurIcon({ className }: IconProps) {
  return <LineIcon name="UserStar" className={className} />;
}

export function HeatedTableIcon({ className }: IconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      width={24}
      height={24}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M4.25 11.15h15.5v2.7H4.25z" />
      <path d="M6.6 13.85V19M17.4 13.85V19" />
      <path d="M8.1 8.35c.7-.7.7-1.55 0-2.25M12 8.35c.7-.7.7-1.55 0-2.25M15.9 8.35c.7-.7.7-1.55 0-2.25" />
    </svg>
  );
}

export function PrivateRoomIcon({ className }: IconProps) {
  return <LineIcon name="EyeClosed" className={className} />;
}
