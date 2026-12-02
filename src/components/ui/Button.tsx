import type { ComponentProps } from 'react'
import { Link, type LinkProps } from 'react-router-dom'
import { buttonClass, type ButtonStyleOptions } from './button-styles'

type ButtonProps = ComponentProps<'button'> & ButtonStyleOptions

/** Button mit Variante (primary/secondary/ghost/danger) und Größe. Standard-`type` ist „button“. */
export function Button({ variant, size, block, className, type = 'button', ...rest }: ButtonProps) {
  return (
    <button type={type} className={buttonClass({ variant, size, block, className })} {...rest} />
  )
}

type ButtonLinkProps = LinkProps & ButtonStyleOptions

/** Router-Link im Button-Look. */
export function ButtonLink({ variant, size, block, className, ...rest }: ButtonLinkProps) {
  return <Link className={buttonClass({ variant, size, block, className })} {...rest} />
}

type IconButtonProps = Omit<ComponentProps<'button'>, 'aria-label'> & {
  'aria-label': string
  variant?: 'secondary' | 'ghost'
}

/** Quadratischer Icon-Button (44 px). Das Label ist Pflicht, das Icon steht als Kind. */
export function IconButton({
  variant = 'secondary',
  className = '',
  type = 'button',
  ...rest
}: IconButtonProps) {
  return (
    <button
      type={type}
      className={buttonClass({ variant, className: `size-11 shrink-0 rounded-2xl ${className}` })}
      {...rest}
    />
  )
}
