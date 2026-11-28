import { motion, useReducedMotion } from 'motion/react'
import type { HTMLAttributes, ReactNode } from 'react'

export function FadeIn({
  children,
  className,
}: {
  children: ReactNode
  delay?: number
  className?: string
}) {
  return <div className={className}>{children}</div>
}

export function MotionRow({
  children,
  className,
  onClick,
}: {
  children: ReactNode
  index?: number
  className?: string
  onClick?: () => void
} & HTMLAttributes<HTMLDivElement>) {
  const reduce = useReducedMotion()
  return (
    <motion.div layout={!reduce} className={className} onClick={onClick}>
      {children}
    </motion.div>
  )
}
