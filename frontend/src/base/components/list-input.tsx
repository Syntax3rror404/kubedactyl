import { useState } from "react"
import { XIcon } from "lucide-react"

import { FormField, type FieldProps } from "@/base/components/fields"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

interface ListInputProps {
  values: string[]
  onChange: (values: string[]) => void
  placeholder?: string
  unique?: boolean
  /** Key that also adds the value (besides Enter); "" for none, e.g. when values contain commas. */
  separator?: string
}

/**
 * Values as removable chips (a command, hosts, DNS servers); Enter or the separator adds the typed value, Backspace in
 * the empty field removes the last one. A pasted list becomes one chip per value. unique leaves out a value that is
 * there already.
 */
export function ListInput({
  id,
  "aria-label": label,
  "aria-invalid": invalid,
  values,
  onChange,
  placeholder = "Add, then Enter",
  unique,
  separator = ",",
  className,
}: ListInputProps & {
  id?: string
  "aria-label"?: string
  "aria-invalid"?: boolean
  className?: string
}) {
  const [text, setText] = useState("")
  const split = (s: string) => (separator ? s.split("\n").flatMap((l) => l.split(separator)) : s.split("\n"))
  const add = (typed: string) => {
    const added = split(typed)
      .map((v) => v.trim())
      .filter(Boolean)
    if (added.length) onChange(unique ? [...new Set([...values, ...added])] : [...values, ...added])
    setText("")
  }
  return (
    // Styled like the shadcn Input around the chips; the typing field inside has no frame of its own.
    <div
      className={cn(
        "flex min-h-8 flex-wrap items-center gap-1.5 rounded-lg border border-input bg-transparent px-2 py-1 transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 dark:bg-input/30",
        invalid && "border-destructive ring-3 ring-destructive/20 dark:border-destructive/50 dark:ring-destructive/40",
        className,
      )}
    >
      {values.map((v, i) => (
        <Badge key={i} variant="secondary" className="gap-0.5 pr-0.5">
          {v}
          <Button
            variant="ghost"
            size="icon-xs"
            className="size-4"
            aria-label={`Remove ${v}`}
            onClick={() => onChange(values.filter((_, j) => j !== i))}
          >
            <XIcon />
          </Button>
        </Badge>
      ))}
      <input
        id={id}
        aria-label={label}
        aria-invalid={invalid}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || (separator && e.key === separator)) {
            e.preventDefault()
            add(text)
          } else if (e.key === "Backspace" && !text && values.length) {
            onChange(values.slice(0, -1))
          }
        }}
        onPaste={(e) => {
          const pasted = e.clipboardData.getData("text")
          if (split(pasted.trim()).length < 2) return
          e.preventDefault()
          add(text + pasted)
        }}
        onBlur={() => add(text)}
        placeholder={values.length ? "" : placeholder}
        className="min-w-32 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground md:text-sm"
      />
    </div>
  )
}

/** The same with a label. */
export function ListField({ values, onChange, placeholder, unique, separator, ...field }: FieldProps & ListInputProps) {
  return (
    <FormField {...field}>
      {(control) => <ListInput {...control} {...{ values, onChange, placeholder, unique, separator }} />}
    </FormField>
  )
}
