"use client";

import type { CepState } from "@/components/use-cep-lookup";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { formatCep } from "@/lib/cep";
import { BR_STATES } from "@/lib/signup";

export type AddressValues = {
  country: string;
  postalCode: string;
  state: string;
  city: string;
  district: string;
  street: string;
  number: string;
  complement: string;
};

export type AddressErrors = Partial<Record<keyof AddressValues, string>>;

function cepHint(state: CepState, brazil: boolean): string | undefined {
  if (state === "loading") return "Buscando o endereço…";
  if (state === "found") return "Endereço preenchido. Confira e corrija se precisar.";
  if (state === "missing") return "CEP não encontrado. Confira os números ou preencha o endereço.";
  if (state === "down") return "Não foi possível buscar o CEP agora. Preencha o endereço.";
  return brazil ? "Preenchemos o endereço para você." : undefined;
}

/**
 * The address form shared by the sign-up (step 2) and the profile. Field ids are `${idPrefix}-<field>`,
 * so each page can move focus to a field by name. A Brazilian address starts from the CEP; elsewhere
 * the state is free text and the district is optional.
 */
export function AddressFields({
  idPrefix,
  values,
  errors,
  cep,
  onChange,
  onBlur,
}: {
  idPrefix: string;
  values: AddressValues;
  errors: AddressErrors;
  cep: CepState;
  onChange: <K extends keyof AddressValues>(key: K, value: AddressValues[K]) => void;
  onBlur?: (key: keyof AddressValues) => void;
}) {
  const brazil = values.country === "BR";
  const blur = (key: keyof AddressValues) => () => onBlur?.(key);
  return (
    <>
      <Field
        id={`${idPrefix}-postalCode`}
        label={brazil ? "CEP" : "Código postal"}
        error={errors.postalCode}
        hint={cepHint(cep, brazil)}
      >
        {(control) => (
          <Input
            {...control}
            inputMode={brazil ? "numeric" : "text"}
            autoComplete="postal-code"
            placeholder={brazil ? "00000-000" : undefined}
            value={values.postalCode}
            onChange={(event) =>
              onChange("postalCode", brazil ? formatCep(event.target.value) : event.target.value)
            }
            onBlur={blur("postalCode")}
          />
        )}
      </Field>
      <Field
        id={`${idPrefix}-state`}
        label={brazil ? "Estado" : "Estado ou região"}
        error={errors.state}
      >
        {(control) =>
          brazil ? (
            <Select
              {...control}
              autoComplete="address-level1"
              value={values.state}
              onChange={(event) => onChange("state", event.target.value)}
            >
              <option value="">Escolha o estado</option>
              {BR_STATES.map(([code, name]) => (
                <option key={code} value={code}>
                  {name}
                </option>
              ))}
            </Select>
          ) : (
            <Input
              {...control}
              autoComplete="address-level1"
              value={values.state}
              onChange={(event) => onChange("state", event.target.value)}
              onBlur={blur("state")}
            />
          )
        }
      </Field>
      <Field id={`${idPrefix}-city`} label="Cidade" error={errors.city}>
        {(control) => (
          <Input
            {...control}
            autoComplete="address-level2"
            value={values.city}
            onChange={(event) => onChange("city", event.target.value)}
            onBlur={blur("city")}
          />
        )}
      </Field>
      <Field
        id={`${idPrefix}-district`}
        label={brazil ? "Bairro" : "Bairro ou distrito"}
        optional={!brazil}
        error={errors.district}
      >
        {(control) => (
          <Input
            {...control}
            autoComplete="address-level3"
            value={values.district}
            onChange={(event) => onChange("district", event.target.value)}
            onBlur={blur("district")}
          />
        )}
      </Field>
      <Field id={`${idPrefix}-street`} label="Rua" error={errors.street}>
        {(control) => (
          <Input
            {...control}
            autoComplete="address-line1"
            value={values.street}
            onChange={(event) => onChange("street", event.target.value)}
            onBlur={blur("street")}
          />
        )}
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field id={`${idPrefix}-number`} label="Número" error={errors.number}>
          {(control) => (
            <Input
              {...control}
              autoComplete="off"
              value={values.number}
              onChange={(event) => onChange("number", event.target.value)}
              onBlur={blur("number")}
            />
          )}
        </Field>
        <Field id={`${idPrefix}-complement`} label="Complemento" optional error={errors.complement}>
          {(control) => (
            <Input
              {...control}
              autoComplete="address-line2"
              value={values.complement}
              onChange={(event) => onChange("complement", event.target.value)}
            />
          )}
        </Field>
      </div>
    </>
  );
}
