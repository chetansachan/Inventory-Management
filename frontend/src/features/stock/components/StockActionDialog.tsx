import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Field, Input, Select } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { AlertIcon } from '@/components/ui/icons';
import { useAdjust, useReceive, useShip, useTransfer } from '@/features/stock/api';
import type { Variant, Warehouse } from '@/lib/api/types';
import { describeError } from '@/lib/errors';

export type StockMode = 'receive' | 'ship' | 'transfer' | 'adjust';

const COPY: Record<StockMode, { title: string; description: string; submit: string }> = {
  receive: {
    title: 'Receive stock',
    description: 'Appends a RECEIPT movement and adds to the cached level in one transaction.',
    submit: 'Record receipt',
  },
  ship: {
    title: 'Ship stock',
    description: 'The guard rejects the shipment if the warehouse does not have enough on hand.',
    submit: 'Record shipment',
  },
  transfer: {
    title: 'Transfer stock',
    description: 'Writes paired TRANSFER_OUT and TRANSFER_IN movements under one transfer id.',
    submit: 'Record transfer',
  },
  adjust: {
    title: 'Adjust stock',
    description: 'A counted quantity creates an ADJUSTMENT movement with a mandatory reason.',
    submit: 'Save adjustment',
  },
};

interface StockActionDialogProps {
  mode: StockMode;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  variants: Variant[];
  warehouses: Warehouse[];
  presetVariantId?: string;
  presetWarehouseId?: string;
}

export function StockActionDialog({
  mode,
  open,
  onOpenChange,
  variants,
  warehouses,
  presetVariantId,
  presetWarehouseId,
}: StockActionDialogProps) {
  const copy = COPY[mode];
  const { notify } = useToast();
  const receive = useReceive();
  const ship = useShip();
  const transfer = useTransfer();
  const adjust = useAdjust();

  const [variantId, setVariantId] = useState('');
  const [warehouseId, setWarehouseId] = useState('');
  const [toWarehouseId, setToWarehouseId] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [countedQuantity, setCountedQuantity] = useState('0');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setVariantId(presetVariantId ?? variants[0]?.id ?? '');
    setWarehouseId(presetWarehouseId ?? warehouses[0]?.id ?? '');
    setToWarehouseId(warehouses[1]?.id ?? warehouses[0]?.id ?? '');
    setQuantity('1');
    setCountedQuantity('0');
    setReason('');
    setError(null);
  }, [open, presetVariantId, presetWarehouseId, variants, warehouses]);

  const pending = receive.isPending || ship.isPending || transfer.isPending || adjust.isPending;

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    try {
      if (mode === 'receive') {
        await receive.mutateAsync({
          variantId,
          warehouseId,
          quantity: Number(quantity),
          ...(reason ? { reason } : {}),
        });
      } else if (mode === 'ship') {
        await ship.mutateAsync({
          variantId,
          warehouseId,
          quantity: Number(quantity),
          ...(reason ? { reason } : {}),
        });
      } else if (mode === 'transfer') {
        await transfer.mutateAsync({
          variantId,
          fromWarehouseId: warehouseId,
          toWarehouseId,
          quantity: Number(quantity),
          ...(reason ? { reason } : {}),
        });
      } else {
        await adjust.mutateAsync({
          variantId,
          warehouseId,
          countedQuantity: Number(countedQuantity),
          reason,
        });
      }

      notify({
        tone: 'success',
        title: `${copy.title} recorded`,
        message: 'The ledger and stock level were updated together.',
      });
      onOpenChange(false);
    } catch (cause) {
      setError(describeError(cause));
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={copy.title}
      description={copy.description}
    >
      <form onSubmit={onSubmit} className="grid gap-4" noValidate>
        <Field id="stock-variant" label="Variant" required>
          {(aria) => (
            <Select
              {...aria}
              id="stock-variant"
              value={variantId}
              onChange={(event) => setVariantId(event.target.value)}
              required
            >
              <option value="">Choose a variant</option>
              {variants.map((variant) => (
                <option key={variant.id} value={variant.id}>
                  {variant.sku}
                </option>
              ))}
            </Select>
          )}
        </Field>

        <Field
          id="stock-warehouse"
          label={mode === 'transfer' ? 'From warehouse' : 'Warehouse'}
          required
        >
          {(aria) => (
            <Select
              {...aria}
              id="stock-warehouse"
              value={warehouseId}
              onChange={(event) => setWarehouseId(event.target.value)}
              required
            >
              <option value="">Choose a warehouse</option>
              {warehouses.map((warehouse) => (
                <option key={warehouse.id} value={warehouse.id}>
                  {warehouse.code} · {warehouse.name}
                </option>
              ))}
            </Select>
          )}
        </Field>

        {mode === 'transfer' ? (
          <Field id="stock-to-warehouse" label="To warehouse" required>
            {(aria) => (
              <Select
                {...aria}
                id="stock-to-warehouse"
                value={toWarehouseId}
                onChange={(event) => setToWarehouseId(event.target.value)}
                required
              >
                {warehouses
                  .filter((warehouse) => warehouse.id !== warehouseId)
                  .map((warehouse) => (
                    <option key={warehouse.id} value={warehouse.id}>
                      {warehouse.code} · {warehouse.name}
                    </option>
                  ))}
              </Select>
            )}
          </Field>
        ) : null}

        {mode === 'adjust' ? (
          <Field
            id="stock-counted"
            label="Counted quantity"
            hint="The movement delta is calculated from the current level."
            required
          >
            {(aria) => (
              <Input
                {...aria}
                id="stock-counted"
                type="number"
                inputMode="numeric"
                min={0}
                step={1}
                value={countedQuantity}
                onChange={(event) => setCountedQuantity(event.target.value)}
                required
              />
            )}
          </Field>
        ) : (
          <Field id="stock-quantity" label="Quantity" required>
            {(aria) => (
              <Input
                {...aria}
                id="stock-quantity"
                type="number"
                inputMode="numeric"
                min={1}
                step={1}
                value={quantity}
                onChange={(event) => setQuantity(event.target.value)}
                required
              />
            )}
          </Field>
        )}

        <Field
          id="stock-reason"
          label="Reason"
          hint={mode === 'adjust' ? 'Required for adjustments.' : 'Optional context for the ledger.'}
          required={mode === 'adjust'}
        >
          {(aria) => (
            <Input
              {...aria}
              id="stock-reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              required={mode === 'adjust'}
              maxLength={500}
            />
          )}
        </Field>

        {error ? (
          <p role="alert" className="flex items-center gap-1.5 text-xs text-danger">
            <AlertIcon className="size-3.5" />
            {error}
          </p>
        ) : null}

        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" loading={pending}>
            {copy.submit}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
