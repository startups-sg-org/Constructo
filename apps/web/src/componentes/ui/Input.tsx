import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from "react";
import { cn } from "../../utils/classes";
import FormField from "./FormField";
import {
    getFieldControlClassName,
    resolveFieldDescribedBy,
    type FieldSize,
} from "./fieldUtils";

export type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "size"> & {
    label?: ReactNode;
    hint?: string;
    error?: string;
    hideLabel?: boolean;
    sizeVariant?: FieldSize;
    wrapperClassName?: string;
    leftIcon?: ReactNode;
};

const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
    {
        id,
        label,
        hint,
        error,
        required,
        hideLabel = false,
        sizeVariant = "md",
        wrapperClassName,
        className,
        leftIcon,
        "aria-describedby": externalDescribedBy,
        "aria-invalid": externalInvalid,
        ...props
    },
    ref,
) {
    const generatedId = useId();
    const fieldId = id ?? generatedId;
    const isInvalid = Boolean(error) || externalInvalid === true || externalInvalid === "true";
    const describedBy = resolveFieldDescribedBy(fieldId, hint, error, externalDescribedBy);

    const inputElement = (
        <div className="relative min-w-0">
            {leftIcon && (
                <span
                    className="pointer-events-none absolute inset-y-0 left-3 grid place-items-center text-[14px] text-foreground-muted"
                    aria-hidden="true"
                >
                    {leftIcon}
                </span>
            )}
            <input
                ref={ref}
                id={fieldId}
                required={required}
                aria-invalid={isInvalid || undefined}
                aria-describedby={describedBy}
                className={cn(
                    getFieldControlClassName(sizeVariant),
                    Boolean(leftIcon) && "pl-9",
                    className,
                )}
                {...props}
            />
        </div>
    );

    if (!label && !hint && !error) {
        return inputElement;
    }

    return (
        <FormField
            htmlFor={fieldId}
            label={label}
            required={required}
            hint={hint}
            error={error}
            hideLabel={hideLabel}
            className={wrapperClassName}
        >
            {inputElement}
        </FormField>
    );
});

export default Input;
