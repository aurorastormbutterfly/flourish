import type { ButtonHTMLAttributes, ReactNode } from "react";

import styles from "./FormFields.module.scss";

export interface SelectOption<T extends string = string> {
  value: T;
  label: string;
}

interface TextFieldProps {
  id: string;
  label: string;
  type?: "text" | "number" | "time";
  value: string;
  onChange: (nextValue: string) => void;
  min?: number;
  max?: number;
  step?: number;
  placeholder?: string;
  list?: string;
  fullWidth?: boolean;
}

export function TextField({
  id,
  label,
  type = "text",
  value,
  onChange,
  min,
  max,
  step,
  placeholder,
  list,
  fullWidth = false,
}: TextFieldProps) {
  return (
    <div className={`${styles.field} ${fullWidth ? styles.fullWidth : ""}`}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      <input
        id={id}
        type={type}
        min={min}
        max={max}
        step={step}
        list={list}
        placeholder={placeholder}
        className={styles.input}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

interface TextareaFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (nextValue: string) => void;
  hint?: string;
  placeholder?: string;
  disabled?: boolean;
  rows?: number;
  fullWidth?: boolean;
}

export function TextareaField({
  id,
  label,
  value,
  onChange,
  hint,
  placeholder,
  disabled = false,
  rows = 3,
  fullWidth = false,
}: TextareaFieldProps) {
  const hintId = hint ? `${id}-hint` : undefined;

  return (
    <div className={`${styles.field} ${fullWidth ? styles.fullWidth : ""}`}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      {hint && (
        <p id={hintId} className={styles.hint}>
          {hint}
        </p>
      )}
      <textarea
        id={id}
        rows={rows}
        className={styles.textarea}
        aria-describedby={hintId}
        placeholder={placeholder}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

interface SelectFieldProps<T extends string> {
  id: string;
  label: string;
  value: T;
  options: ReadonlyArray<SelectOption<T>>;
  onChange: (nextValue: T) => void;
  placeholderOption?: string;
  fullWidth?: boolean;
}

export function SelectField<T extends string>({
  id,
  label,
  value,
  options,
  onChange,
  placeholderOption,
  fullWidth = false,
}: SelectFieldProps<T>) {
  return (
    <div className={`${styles.field} ${fullWidth ? styles.fullWidth : ""}`}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      <select
        id={id}
        className={styles.select}
        value={value}
        onChange={(event) => onChange(event.target.value as T)}
      >
        {placeholderOption !== undefined && (
          <option value="">{placeholderOption}</option>
        )}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

interface CheckboxFieldProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  alignEnd?: boolean;
  fullWidth?: boolean;
}

export function CheckboxField({
  label,
  checked,
  onChange,
  alignEnd = false,
  fullWidth = false,
}: CheckboxFieldProps) {
  const wrapperClass = [
    styles.field,
    alignEnd ? styles.checkboxField : "",
    fullWidth ? styles.fullWidth : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={wrapperClass}>
      <label className={styles.checkboxLabel}>
        <input
          type="checkbox"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
        />
        <span>{label}</span>
      </label>
    </div>
  );
}

type ButtonVariant = "primary" | "secondary" | "danger";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: styles.buttonPrimary,
  secondary: styles.buttonSecondary,
  danger: styles.buttonDanger,
};

export function Button({
  variant = "secondary",
  type = "button",
  className,
  children,
  ...rest
}: ButtonProps) {
  const classes = [styles.button, VARIANT_CLASSES[variant], className ?? ""]
    .filter(Boolean)
    .join(" ");

  return (
    <button type={type} className={classes} {...rest}>
      {children}
    </button>
  );
}

interface RadioGroupFieldProps<T extends string> {
  legend: string;
  name: string;
  value: T;
  options: ReadonlyArray<SelectOption<T>>;
  onChange: (nextValue: T) => void;
}

export function RadioGroupField<T extends string>({
  legend,
  name,
  value,
  options,
  onChange,
}: RadioGroupFieldProps<T>) {
  return (
    <fieldset className={styles.fieldset}>
      <legend className={styles.legend}>{legend}</legend>
      <div className={styles.radioGrid}>
        {options.map((option) => (
          <label key={option.value} className={styles.radioLabel}>
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              className={styles.visuallyHiddenInput}
            />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

interface RangeFieldProps {
  id: string;
  label: string;
  min: number;
  max: number;
  step?: number;
  value: number;
  readout: string;
  valueText?: string;
  onChange: (nextValue: number) => void;
}

export function RangeField({
  id,
  label,
  min,
  max,
  step = 1,
  value,
  readout,
  valueText,
  onChange,
}: RangeFieldProps) {
  return (
    <div className={styles.rangeField}>
      <label htmlFor={id} className={styles.legend}>
        {label}
      </label>
      <div className={styles.rangeRow}>
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          aria-valuetext={valueText}
          onChange={(event) => onChange(Number(event.target.value))}
          className={styles.rangeInput}
        />
        <output htmlFor={id} className={styles.rangeReadout}>
          {readout}
        </output>
      </div>
    </div>
  );
}
