import { BriefcaseBusiness, Car, CircleDollarSign, HeartPulse, House, ReceiptText, ShoppingBasket, Sparkles, Utensils, WalletCards } from 'lucide-react'

const icons = { BriefcaseBusiness, Car, CircleDollarSign, HeartPulse, House, ReceiptText, ShoppingBasket, Sparkles, Utensils }

export function CategoryIcon({ name, size = 18 }: { name: string; size?: number }) {
  const Icon = icons[name as keyof typeof icons] ?? WalletCards
  return <Icon size={size} />
}
