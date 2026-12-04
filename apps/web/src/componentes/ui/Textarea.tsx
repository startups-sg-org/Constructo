import { forwardRef, useId, type ReactNode, type TextareaHTMLAttributes } from "react";
import { cn } from "../../utils/classes";
import FormField from "./FormField";
import {
    getFieldControlClassName,
    resolveFieldDescribedBy,
    type FieldSize,
} from "./fieldUtils";

export type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
    label?: ReactNode;
    hint?: string;
    error?: string;
    hideLabel?: boolean;
    sizeVariant?: FieldSize;
    wrapperClassName?: string;
};

const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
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

    const textareaElement = (
        <textarea
            ref={ref}
            id={fieldId}
            required={required}
            aria-invalid={isInvalid || undefined}
            aria-describedby={describedBy}
            className={cn(
                getFieldControlClassName(sizeVariant),
                "min-h-24 resize-y",
                className,
            )}
            {...props}
        />
    );

    if (!label && !hint && !error) {
        return textareaElement;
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
            {textareaElement}
        </FormField>
    );
});

export default Textarea;
