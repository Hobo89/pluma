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
  return <LineIcon name="BedReady" className={className} />;
}

export function PrivateRoomIcon({ className }: IconProps) {
  return <LineIcon name="EyeClosed" className={className} />;
}
