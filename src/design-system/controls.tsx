import { LineIcon } from "../components/LineIcon";
import { Button, Checkbox, Input, Label, Radio, RadioGroup, Text, TextArea, TextField, type ButtonProps } from "react-aria-components";
import "./controls.css";

type ActionProps = Omit<ButtonProps, "className"> & {
  variant?: "secondary" | "inverse";
  className?: string;
};

export function ActionButton({ className, variant, ...props }: ActionProps) {
  return <Button {...props} className={["pluma-action", className].filter(Boolean).join(" ")} data-variant={variant} />;
}

type ChoicesProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string; detail?: string }[];
};

export function ChoiceGroup({ label, value, onChange, options }: ChoicesProps) {
  return (
    <RadioGroup className="pluma-choices" aria-label={label} orientation="horizontal" value={value} onChange={onChange}>
      {options.map(option => (
        <Radio className="pluma-choice" value={option.value} key={option.value}>
          <span>{option.label}</span>
          {option.detail && <strong>{option.detail}</strong>}
        </Radio>
      ))}
    </RadioGroup>
  );
}

type FieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: "email" | "tel" | "text";
  autoComplete?: string;
  maxLength: number;
  hint?: string;
  required?: boolean;
  rows?: number;
};

export function Field({ label, value, onChange, hint, required, rows, ...input }: FieldProps) {
  return (
    <TextField className="pluma-field" value={value} onChange={onChange} isRequired={required}
      validationBehavior="native" {...input}>
      <Label>{label}</Label>
      {rows ? <TextArea rows={rows} className="pluma-input" /> : <Input className="pluma-input" />}
      {hint && <Text slot="description" className="pluma-help">{hint}</Text>}
    </TextField>
  );
}

type CheckProps = { label: string; hint?: string; selected: boolean; onChange: (value: boolean) => void };

export function Check({ label, hint, selected, onChange }: CheckProps) {
  return (
    <Checkbox className="pluma-check" isSelected={selected} onChange={onChange}>
      <span className="pluma-mark" aria-hidden="true"><LineIcon name="Check" size={16} /></span>
      <span>{label}{hint && <small className="pluma-help">{hint}</small>}</span>
    </Checkbox>
  );
}
