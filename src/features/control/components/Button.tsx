import { motion, type HTMLMotionProps } from 'motion/react'

type Variant = 'gold' | 'glass' | 'ghost'

const styles: Record<Variant, string> = {
  gold:
    'bg-[linear-gradient(180deg,#f5d899,#e3b562_55%,#c8923f)] text-[#1a1206] shadow-[0_10px_30px_-10px_rgb(233_194_122/0.7),inset_0_1px_0_rgb(255_255_255/0.5)] disabled:opacity-40 disabled:shadow-none',
  glass: 'glass text-snow',
  ghost: 'text-mist hover:text-snow',
}

interface Props extends HTMLMotionProps<'button'> {
  variant?: Variant
  icon?: React.ReactNode
}

export function Button({ variant = 'gold', icon, className = '', children, ...rest }: Props) {
  return (
    <motion.button
      whileTap={{ scale: 0.97 }}
      className={`inline-flex min-h-14 w-full items-center justify-center gap-2.5 rounded-2xl px-6 text-[15px] font-bold tracking-wide transition-[filter,opacity] select-none hover:brightness-110 disabled:cursor-not-allowed ${styles[variant]} ${className}`}
      {...rest}
    >
      {icon}
      {children as React.ReactNode}
    </motion.button>
  )
}
