import type { ComponentProps, ReactNode } from "react"
import { Trash2Icon, Undo2Icon } from "lucide-react"

import { UnveilPassword } from "@/base/components/unveil-password"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Slider } from "@/components/ui/slider"
import { Spinner } from "@/components/ui/spinner"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"

/** What every labelled field takes: below the input stands the error or else the hint. */
export interface FieldProps {
  id: string
  label: ReactNode
  hint?: ReactNode
  error?: string
  /** Marks the field without a message, e.g. while a typed password is too short. */
  invalid?: boolean
  className?: string
}

/** Props a field gives its input: the id of the label and whether the value is invalid. */
interface FieldControl {
  id?: string
  "aria-invalid": true | undefined
}

/**
 * A labelled field around any input, the frame of all fields below; `aside` stands to the right of the label. A group
 * without one input (a list of rows, a row of toggles) needs no id and is given as it is.
 *
 * Usage:
 *   <FormField id="name" label="Name" error={errors.name}>{(control) => <Input {...control} … />}</FormField>
 *   <FormField label="Ports" hint="…"><PortList … /></FormField>
 */
export function FormField({
  id,
  label,
  aside,
  hint,
  error,
  invalid,
  className,
  children,
}: Partial<FieldProps> & { aside?: ReactNode; children: ReactNode | ((control: FieldControl) => ReactNode) }) {
  const bad = invalid || error ? true : undefined
  const fieldLabel = label && (
    <FieldLabel htmlFor={id} className="items-center">
      {label}
    </FieldLabel>
  )
  return (
    <Field data-invalid={bad} className={className}>
      {aside ? (
        <div className="flex items-center justify-between gap-2">
          {fieldLabel}
          {aside}
        </div>
      ) : (
        fieldLabel
      )}
      {typeof children === "function" ? children({ id, "aria-invalid": bad }) : children}
      {error ? (
        <FieldError>{error}</FieldError>
      ) : (
        hint && <FieldDescription className="break-words">{hint}</FieldDescription>
      )}
    </Field>
  )
}

type TextInputProps = Pick<
  ComponentProps<"input">,
  "type" | "placeholder" | "maxLength" | "readOnly" | "autoFocus" | "autoComplete"
>

/** A text; with rows a text area for several lines. A text that is only shown (readOnly) needs no onChange. */
export function TextField({
  value,
  onChange,
  rows,
  type,
  placeholder,
  maxLength,
  readOnly,
  autoFocus,
  autoComplete = "off",
  ...field
}: FieldProps & TextInputProps & { value: string; onChange?: (value: string) => void; rows?: number }) {
  const input = { value, placeholder, maxLength, readOnly, autoFocus, autoComplete }
  return (
    <FormField {...field}>
      {(control) =>
        rows ? (
          <Textarea
            {...control}
            {...input}
            rows={rows}
            className="field-sizing-fixed font-mono break-all"
            onChange={(e) => onChange?.(e.target.value)}
          />
        ) : (
          <Input {...control} {...input} type={type} onChange={(e) => onChange?.(e.target.value)} />
        )
      }
    </FormField>
  )
}

/** A number from min (default 1) to max, if there is one; an empty field counts as 0. */
export function NumberField({
  min = 1,
  max,
  value,
  onChange,
  ...field
}: FieldProps & { min?: number; max?: number; value: number; onChange: (value: number) => void }) {
  return (
    <FormField {...field}>
      {(control) => (
        <Input
          {...control}
          type="number"
          min={min}
          max={max}
          value={value}
          onChange={(e) => onChange(e.target.valueAsNumber || 0)}
        />
      )}
    </FormField>
  )
}

/** A number picked with a slider; the value stands to the right of the label, as format writes it. */
export function SliderField({
  min,
  max,
  step,
  format = String,
  value,
  onChange,
  ...field
}: FieldProps & {
  min: number
  max: number
  step: number
  format?: (value: number) => string
  value: number
  onChange: (value: number) => void
}) {
  return (
    <FormField
      {...field}
      aside={<span className="rounded-md bg-muted px-2 py-0.5 text-sm tabular-nums">{format(value)}</span>}
    >
      {(control) => (
        <Slider
          {...control}
          value={[value]}
          min={min}
          max={max}
          step={step}
          onValueChange={(v) => onChange(typeof v === "number" ? v : v[0])}
        />
      )}
    </FormField>
  )
}

interface SelectInputProps<T> {
  items: readonly { value: T; label: ReactNode; disabled?: boolean }[]
  value: T | null
  onChange: (value: T) => void
  placeholder?: string
  disabled?: boolean
  loading?: boolean
}

/**
 * A choice of one of several values with labels; loading shows a spinner in place of the value. An item with the
 * value null stands for "not set".
 */
export function SelectInput<T extends string | number | null>({
  items,
  value,
  onChange,
  placeholder,
  disabled,
  loading,
  className = "w-full",
  ...trigger
}: SelectInputProps<T> &
  Pick<ComponentProps<typeof SelectTrigger>, "id" | "size" | "className" | "aria-label" | "aria-invalid">) {
  return (
    <Select
      items={items}
      value={value}
      onValueChange={(v) => items.some((i) => i.value === v) && onChange(v as T)}
      disabled={disabled}
    >
      <SelectTrigger {...trigger} className={className}>
        {loading ? <Spinner /> : <SelectValue placeholder={placeholder} />}
      </SelectTrigger>
      <SelectContent>
        {items.map((i) => (
          <SelectItem key={i.value ?? ""} value={i.value} disabled={i.disabled}>
            {i.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/** The same with a label. */
export function SelectField<T extends string | number | null>({
  items,
  value,
  onChange,
  placeholder,
  disabled,
  loading,
  ...field
}: FieldProps & SelectInputProps<T>) {
  return (
    <FormField {...field}>
      {(control) => <SelectInput {...control} {...{ items, value, onChange, placeholder, disabled, loading }} />}
    </FormField>
  )
}

/** A switch with its label; children are the description below the label. */
export function SwitchField({
  id,
  label,
  checked,
  onChange,
  disabled,
  className,
  children,
}: {
  id: string
  label: ReactNode
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
  className?: string
  children?: ReactNode
}) {
  const fieldLabel = <FieldLabel htmlFor={id}>{label}</FieldLabel>
  return (
    <Field orientation="horizontal" className={className}>
      <Switch id={id} checked={checked} disabled={disabled} onCheckedChange={onChange} />
      {children ? (
        <div>
          {fieldLabel}
          <FieldDescription>{children}</FieldDescription>
        </div>
      ) : (
        fieldLabel
      )}
    </Field>
  )
}

/** A password with the eye button that shows it. */
export function PasswordField({
  value,
  onChange,
  autoComplete,
  autoFocus,
  ...field
}: FieldProps & {
  value: string
  onChange: (value: string) => void
  autoComplete: "current-password" | "new-password"
  autoFocus?: boolean
}) {
  return (
    <FormField {...field}>
      {(control) => (
        <UnveilPassword
          {...control}
          autoComplete={autoComplete}
          autoFocus={autoFocus}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </FormField>
  )
}

/**
 * A write-only value (password, token): the server never sends it back, `set` tells whether one is stored. Typing
 * replaces it, an empty field keeps it, Remove deletes it on save (value "" in the draft, undefined keeps).
 */
export function SecretField({
  value,
  set,
  empty,
  onChange,
  ...field
}: FieldProps & {
  value: string | undefined
  set: boolean
  /** The placeholder while none is stored. */
  empty: string
  onChange: (value: string | undefined) => void
}) {
  const removing = value === ""
  return (
    <FormField {...field}>
      {(control) => (
        <div className="flex items-center gap-2">
          <UnveilPassword
            {...control}
            autoComplete="off"
            value={value ?? ""}
            onChange={(e) => onChange(e.target.value || undefined)}
            placeholder={removing ? "Removed when you save" : set ? "Stored, type to replace" : empty}
          />
          {set && !value && (
            <Button type="button" variant="ghost" size="sm" onClick={() => onChange(removing ? undefined : "")}>
              {removing ? <Undo2Icon /> : <Trash2Icon />}
              {removing ? "Keep" : "Remove"}
            </Button>
          )}
        </div>
      )}
    </FormField>
  )
}
