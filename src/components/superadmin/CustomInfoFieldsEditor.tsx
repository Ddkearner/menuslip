import { Plus, Trash2 } from 'lucide-react';
import type {
  CustomerInfoField,
  CustomerInfoFieldType,
} from '../../types/menuslip';

const MAX_CUSTOM_FIELDS = 15;

const FIELD_PRESETS: Array<{
  label: string;
  type: CustomerInfoFieldType;
  placeholder: string;
  required?: boolean;
}> = [
  { label: 'Customer Name', type: 'text', placeholder: 'Your full name', required: true },
  { label: 'Phone Number', type: 'tel', placeholder: '10-digit mobile number', required: true },
  { label: 'Venue / Hall Name', type: 'text', placeholder: 'e.g. Tajview Lawn' },
  { label: 'Serving Time', type: 'text', placeholder: 'e.g. 7:30 PM' },
  { label: 'Approx Budget', type: 'text', placeholder: 'e.g. ₹500–₹700/plate' },
];

interface CustomInfoFieldsEditorProps {
  fields?: CustomerInfoField[];
  onChange: (next: CustomerInfoField[]) => void;
}

export function CustomInfoFieldsEditor({
  fields = [],
  onChange,
}: CustomInfoFieldsEditorProps) {
  const canAdd = fields.length < MAX_CUSTOM_FIELDS;

  const addField = (preset?: (typeof FIELD_PRESETS)[number]) => {
    if (!canAdd) return;
    const id = `cf-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    onChange([
      ...fields,
      {
        id,
        label: preset?.label ?? '',
        type: preset?.type ?? 'text',
        placeholder: preset?.placeholder ?? '',
        required: Boolean(preset?.required),
      },
    ]);
  };

  const updateField = (id: string, patch: Partial<CustomerInfoField>) => {
    onChange(fields.map((f) => (f.id === id ? { ...f, ...patch } : f)));
  };

  const removeField = (id: string) => {
    onChange(fields.filter((f) => f.id !== id));
  };

  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[13.5px] font-semibold text-[#1d1d1f]">
            Custom Customer Form Fields
          </p>
          <p className="mt-0.5 text-[11.5px] text-[#6e6e73]">
            Ask customers for extra details (Name, Phone, Venue, Serving Time, etc.) before they send on WhatsApp or download PDF.
          </p>
        </div>
        <span className="shrink-0 text-[11.5px] font-medium text-[#6e6e73] tabular-nums">
          {fields.length}/{MAX_CUSTOM_FIELDS}
        </span>
      </div>

      {/* Quick Presets */}
      <div className="flex flex-wrap gap-1.5">
        {FIELD_PRESETS.map((preset) => {
          const alreadyExists = fields.some(
            (f) => f.label.trim().toLowerCase() === preset.label.toLowerCase()
          );
          return (
            <button
              key={preset.label}
              type="button"
              disabled={!canAdd || alreadyExists}
              onClick={() => addField(preset)}
              className="inline-flex h-[30px] items-center gap-1 rounded-[7px] border border-[#d2d2d7] bg-white px-2.5 text-[11.5px] font-medium text-[#1d1d1f] hover:bg-[#f2f2f7] disabled:opacity-40 cursor-pointer"
            >
              <Plus className="h-3 w-3" aria-hidden="true" />
              <span>{preset.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          disabled={!canAdd}
          onClick={() => addField()}
          className="inline-flex h-[30px] items-center gap-1 rounded-[7px] bg-[#1d1d1f] px-2.5 text-[11.5px] font-semibold text-white hover:opacity-90 disabled:opacity-40 cursor-pointer"
        >
          <Plus className="h-3 w-3" aria-hidden="true" />
          <span>Custom Field</span>
        </button>
      </div>

      {fields.length === 0 ? (
        <div className="rounded-[10px] border border-dashed border-[#d2d2d7] bg-[#fafafc] p-4 text-center text-[12px] text-[#6e6e73]">
          No custom fields yet. Tap any preset above or <strong>+ Custom Field</strong> to add one.
        </div>
      ) : (
        <div className="space-y-2.5">
          {fields.map((field) => (
            <div
              key={field.id}
              className="rounded-[12px] border border-[#e5e5ea] bg-[#fafafc] p-3 space-y-2.5"
            >
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={60}
                  placeholder="Field label (e.g. Customer Name)"
                  value={field.label}
                  onChange={(e) => updateField(field.id, { label: e.target.value })}
                  className="h-[36px] flex-1 rounded-[8px] border border-[#d2d2d7] bg-white px-2.5 text-[13px] font-medium text-[#1d1d1f] focus:border-[#0071e3] focus:outline-none"
                />
                <select
                  value={field.type}
                  onChange={(e) =>
                    updateField(field.id, {
                      type: e.target.value as CustomerInfoFieldType,
                    })
                  }
                  className="h-[36px] rounded-[8px] border border-[#d2d2d7] bg-white px-2 text-[12.5px] text-[#1d1d1f] focus:border-[#0071e3] focus:outline-none"
                >
                  <option value="text">Text</option>
                  <option value="tel">Phone</option>
                  <option value="number">Number</option>
                  <option value="select">Dropdown</option>
                </select>
                <button
                  type="button"
                  aria-label="Remove field"
                  onClick={() => removeField(field.id)}
                  className="p-1.5 text-[#d70015] hover:bg-[#fff2f2] rounded-[7px] cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {field.type === 'select' ? (
                  <input
                    type="text"
                    placeholder="Options separated by comma (e.g. Morning, Afternoon, Evening)"
                    value={(field.options ?? []).join(', ')}
                    onChange={(e) =>
                      updateField(field.id, {
                        options: e.target.value
                          .split(',')
                          .map((s) => s.trim())
                          .filter(Boolean),
                      })
                    }
                    className="h-[34px] flex-1 min-w-[180px] rounded-[8px] border border-[#d2d2d7] bg-white px-2.5 text-[12px] text-[#1d1d1f] focus:border-[#0071e3] focus:outline-none"
                  />
                ) : (
                  <input
                    type="text"
                    maxLength={80}
                    placeholder="Placeholder hint (optional)"
                    value={field.placeholder ?? ''}
                    onChange={(e) =>
                      updateField(field.id, { placeholder: e.target.value })
                    }
                    className="h-[34px] flex-1 min-w-[180px] rounded-[8px] border border-[#d2d2d7] bg-white px-2.5 text-[12px] text-[#1d1d1f] focus:border-[#0071e3] focus:outline-none"
                  />
                )}

                <label className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#d2d2d7] bg-white px-2.5 h-[34px] text-[12px] font-medium text-[#1d1d1f] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(field.required)}
                    onChange={(e) =>
                      updateField(field.id, { required: e.target.checked })
                    }
                    className="h-3.5 w-3.5 accent-[#0071e3]"
                  />
                  <span>Required</span>
                </label>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
