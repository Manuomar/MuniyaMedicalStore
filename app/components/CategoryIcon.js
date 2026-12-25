import {
  Pill,
  HeartPulse,
  Baby,
  Leaf,
  Stethoscope,
  Sparkles,
  Thermometer,
  Activity,
  Droplets,
  ShieldPlus,
} from "lucide-react";

const MAP = [
  { key: "baby", Icon: Baby },
  { key: "ayurveda", Icon: Leaf },
  { key: "first aid", Icon: Stethoscope },
  { key: "heart", Icon: HeartPulse },
  { key: "diabetic", Icon: Activity },
  { key: "skin", Icon: Sparkles },
  { key: "cold", Icon: Thermometer },
  { key: "digest", Icon: Droplets },
  { key: "vitamin", Icon: ShieldPlus },
];

export default function CategoryIcon({
  category = "",
  className = "h-8 w-8",
  bgClassName = "rounded-lg bg-[#f2f5f4] text-forest/70",
}) {
  const lower = category.toLowerCase();
  const match = MAP.find((m) => lower.includes(m.key));
  const Icon = match?.Icon || Pill;

  return (
    <div className={`flex h-full w-full items-center justify-center ${bgClassName}`}>
      <Icon className={className} strokeWidth={1.6} aria-hidden="true" />
    </div>
  );
}
