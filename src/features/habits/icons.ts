import {
  Apple,
  Ban,
  Bed,
  Bike,
  BookOpen,
  Brain,
  Droplets,
  Dumbbell,
  Flag,
  Footprints,
  GlassWater,
  GraduationCap,
  Heart,
  Languages,
  Leaf,
  type LucideIcon,
  Mosque,
  PenLine,
  Pill,
  Star,
  Sunrise,
  Utensils,
  Wallet,
} from 'lucide-react'

/** The icons a habit can have. The key is what gets stored, with the name VoiceOver reads. */
export const HABIT_ICONS: Record<string, { icon: LucideIcon; name: string }> = {
  star: { icon: Star, name: 'نجمة' },
  book: { icon: BookOpen, name: 'كتاب' },
  water: { icon: GlassWater, name: 'مياه' },
  walk: { icon: Footprints, name: 'مشي' },
  bed: { icon: Bed, name: 'نوم' },
  sunrise: { icon: Sunrise, name: 'صباح' },
  brain: { icon: Brain, name: 'تركيز' },
  study: { icon: GraduationCap, name: 'مذاكرة' },
  pen: { icon: PenLine, name: 'كتابة' },
  languages: { icon: Languages, name: 'لغات' },
  food: { icon: Utensils, name: 'أكل' },
  apple: { icon: Apple, name: 'تفاحة' },
  bike: { icon: Bike, name: 'عجلة' },
  dumbbell: { icon: Dumbbell, name: 'جيم' },
  pill: { icon: Pill, name: 'مكمّل' },
  heart: { icon: Heart, name: 'قلب' },
  care: { icon: Droplets, name: 'عناية' },
  wallet: { icon: Wallet, name: 'فلوس' },
  leaf: { icon: Leaf, name: 'ورقة شجر' },
  flag: { icon: Flag, name: 'علم' },
  stop: { icon: Ban, name: 'ممنوع' },
}

/** Belongs to the prayer habit and is not offered for others. */
const RESERVED: Record<string, LucideIcon> = { mosque: Mosque }

export const habitIcon = (key: string): LucideIcon => HABIT_ICONS[key]?.icon ?? RESERVED[key] ?? Star
