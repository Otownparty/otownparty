import { User } from "lucide-react";

type Props = {
  src?: string | null;
  name?: string | null;
  size?: number;
  className?: string;
};

// Real photo when there is one; otherwise a plain grey circle like Instagram's
// default avatar. Never a stock photo of somebody who isn't a member.
const RaverAvatar = ({ src, name, size = 32, className = "" }: Props) => {
  if (src) {
    return (
      <img
        src={src}
        alt={name ?? ""}
        loading="lazy"
        style={{ width: size, height: size }}
        className={`rounded-full object-cover bg-[#262626] shrink-0 ${className}`}
      />
    );
  }
  return (
    <div
      style={{ width: size, height: size }}
      className={`rounded-full bg-[#262626] text-[#737373] flex items-center justify-center shrink-0 ${className}`}
      aria-label={name ?? "Raver"}
    >
      <User size={Math.round(size * 0.5)} />
    </div>
  );
};

export default RaverAvatar;
