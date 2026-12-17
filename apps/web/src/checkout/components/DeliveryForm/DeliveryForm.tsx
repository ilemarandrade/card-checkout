import { useFormContext } from 'react-hook-form';

import type { DeliveryFormValues } from '@/checkout/schemas';
import { Input } from '@/shared/ui/atoms/Input';
import { FormField } from '@/shared/ui/molecules/FormField';

export interface DeliveryFormProps {
  /** Locks every field, for example while the card is being tokenized. */
  disabled?: boolean;
}

/** Delivery fields wired to the surrounding `FormProvider` (`deliverySchema` rules and messages). */
export function DeliveryForm({ disabled = false }: DeliveryFormProps) {
  const {
    register,
    formState: { errors },
  } = useFormContext<DeliveryFormValues>();

  return (
    <fieldset className="m-0 flex min-w-0 flex-col gap-3 border-0 p-0" disabled={disabled}>
      <legend className="text-md mb-1 p-0 font-bold">Entrega y contacto</legend>
      <FormField label="Nombre completo" error={errors.fullName?.message}>
        <Input
          {...register('fullName')}
          disabled={disabled}
          autoComplete="name"
          placeholder="Nombre y apellidos"
        />
      </FormField>
      <FormField
        label="Correo electrónico"
        hint="Te enviaremos el comprobante."
        error={errors.email?.message}
      >
        <Input
          {...register('email')}
          disabled={disabled}
          type="email"
          autoComplete="email"
          placeholder="nombre@correo.com"
        />
      </FormField>
      <FormField label="Celular" error={errors.phone?.message}>
        <Input
          {...register('phone')}
          disabled={disabled}
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          placeholder="300 000 0000"
        />
      </FormField>
      <FormField label="Dirección" error={errors.addressLine?.message}>
        <Input
          {...register('addressLine')}
          disabled={disabled}
          autoComplete="street-address"
          placeholder="Calle, número, apartamento"
        />
      </FormField>
      <div className="grid grid-cols-2 gap-3">
        <FormField label="Ciudad" error={errors.city?.message}>
          <Input
            {...register('city')}
            disabled={disabled}
            autoComplete="address-level2"
            placeholder="Ciudad"
          />
        </FormField>
        <FormField label="Departamento" error={errors.region?.message}>
          <Input
            {...register('region')}
            disabled={disabled}
            autoComplete="address-level1"
            placeholder="Departamento"
          />
        </FormField>
      </div>
    </fieldset>
  );
}
