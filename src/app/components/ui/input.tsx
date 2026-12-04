import * as React from "react";
import { cn } from "../../../lib/utils";
import { isCoarsePointer } from "../../../lib/hooks/useTouchKeyboard";

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, autoFocus, inputMode, pattern, onChange, ...props }, ref) => {
    // On tablets, focusing a field opens the on-screen keyboard, so fields only
    // take focus when tapped.
    const shouldAutoFocus = autoFocus && !isCoarsePointer();

    // Whole-number fields render as text with a numeric inputMode: iPadOS shows a
    // full keyboard for type="number" but a numpad for inputMode="numeric".
    // Range checks (min/max) are done by each form's own validation.
    const isNumber = type === "number";
    const handleChange = isNumber
      ? (e: React.ChangeEvent<HTMLInputElement>) => {
          const digits = e.target.value.replace(/\D/g, "");
          if (digits !== e.target.value) e.target.value = digits;
          onChange?.(e);
        }
      : onChange;

    return (
      <input
        type={isNumber ? "text" : type}
        inputMode={inputMode ?? (isNumber ? "numeric" : undefined)}
        pattern={pattern ?? (isNumber ? "[0-9]*" : undefined)}
        autoComplete={isNumber ? "off" : props.autoComplete}
        autoFocus={shouldAutoFocus}
        onChange={handleChange}
        className={cn(
          "flex h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm ring-offset-white file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = "Input";

export { Input };
