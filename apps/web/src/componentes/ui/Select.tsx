import { forwardRef, useId, type ReactNode, type SelectHTMLAttributes } from "react";
import FormField from "./FormField";
import {
    getFieldControlClassName,
    resolveFieldDescribedBy,
    type FieldSize,
} from "./fieldUtils";

export type SelectProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, "size"> & {
    label?: ReactNode;
    hint?: string;
    error?: string;
    hideLabel?: boolean;
    sizeVariant?: FieldSize;
    wrapperClassName?: string;
};

const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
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
        children,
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

    const selectElement = (
        <select
            ref={ref}
            id={fieldId}
            required={required}
            aria-invalid={isInvalid || undefined}
            aria-describedby={describedBy}
            className={getFieldControlClassName(sizeVariant, className)}
            {...props}
        >
            {children}
        </select>
    );

    if (!label && !hint && !error) {
        return selectElement;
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
            {selectElement}
        </FormField>
    );
});

export default Select;
