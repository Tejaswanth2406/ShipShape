export default function Button({
  children,
  variant = 'secondary',
  size,
  icon,
  className = '',
  type = 'button',
  ...props
}) {
  const classes = ['button', `button--${variant}`, size ? `button--${size}` : '', className]
    .filter(Boolean)
    .join(' ')

  return (
    <button type={type} className={classes} {...props}>
      {icon}
      {children}
    </button>
  )
}
