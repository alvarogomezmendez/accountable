import type { ButtonHTMLAttributes, Ref } from 'react'
import { Icon, type IconName } from './icons'

const KINDS = {
  main: 'bg-sea text-ink hover:brightness-95',
  plain: 'bg-white text-ink shadow-panel hover:bg-line',
  soft: 'bg-page text-ink hover:bg-line',
  danger: 'bg-raspberry-dark text-white hover:brightness-90',
}

const SIZES = {
  large: 'h-[45px] gap-1.5 px-5 text-[15px]',
  small: 'h-[34px] gap-1 px-3 text-[13px]',
}

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  ref?: Ref<HTMLButtonElement>
  kind?: keyof typeof KINDS
  size?: keyof typeof SIZES
  icon?: IconName
}

export function Button({ kind = 'main', size = 'large', icon, className = '', children, ...rest }: Props) {
  return (
    <button
      type="button"
      className={`inline-flex shrink-0 items-center justify-center rounded-lg font-semibold whitespace-nowrap transition disabled:opacity-60 ${KINDS[kind]} ${SIZES[size]} ${className}`}
      {...rest}
    >
      {icon && <Icon name={icon} className="-ml-[5px]" />}
      {children}
    </button>
  )
}

/** A button that's only an icon. Its label is read aloud, and shows on hover. */
export function IconButton({
  icon,
  label,
  className = '',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { icon: IconName; label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`grid size-8 shrink-0 place-items-center rounded-lg text-quiet hover:bg-line hover:text-ink ${className}`}
      {...rest}
    >
      <Icon name={icon} />
    </button>
  )
}
