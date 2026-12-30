import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import {
  extractLegacyCustomFields,
  resolveCustomerFormConfig,
} from '../../lib/customerForm';
import type {
  CustomerFormConfig,
  CustomerFormFieldConfig,
  CustomerInfoField,
  CustomerInfoFieldType,
} from '../../types/menuslip';

const MAX_TOTAL_FIELDS = 25;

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
  formConfig?: CustomerFormConfig;
  legacyCustomFields?: CustomerInfoField[];
  onChange: (
    nextFormConfig: CustomerFormConfig,
    nextLegacyCustomFields: CustomerInfoField[]
  ) => void;
}

export function CustomInfoFieldsEditor({
  formConfig,
  legacyCustomFields,
  onChange,
}: CustomInfoFieldsEditorProps) {
  const resolved = resolveCustomerFormConfig({
    customerFormConfig: formConfig,
    customInfoFields: legacyCustomFields,
  });
  const fields = resolved.fields;
  const canAdd = fields.length < MAX_TOTAL_FIELDS;

  const commit = (nextConfig: CustomerFormConfig) => {
    onChange(nextConfig, extractLegacyCustomFields(nextConfig.fields));
  };

  const addCustomField = (preset?: (typeof FIELD_PRESETS)[number]) => {
    if (!canAdd) return;
    const id = `cf-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    const nextItem: CustomerFormFieldConfig = {
      id,
      kind: 'custom',
      label: preset?.label ?? '',
      enabled: true,
      required: Boolean(preset?.required),
      type: preset?.type ?? 'text',
      placeholder: preset?.placeholder ?? '',
    };
    commit({
      ...resolved,
      fields: [nextItem, ...fields],
    });
  };

  const updateField = (id: string, patch: Partial<CustomerFormFieldConfig>) => {
    commit({
      ...resolved,
      fields: fields.map((f) => (f.id === id ? { ...f, ...patch } : f)),
    });
  };

  const moveField = (idx: number, delta: -1 | 1) => {
    const targetIdx = idx + delta;
    if (targetIdx < 0 || targetIdx >= fields.length) return;
    const next = [...fields];
    const [moved] = next.splice(idx, 1);
    next.splice(targetIdx, 0, moved);
    commit({ ...resolved, fields: next });
  };

  const removeCustomField = (id: string) => {
    commit({
      ...resolved,
      fields: fields.filter((f) => f.id !== id),
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[13.5px] font-semibold text-[#1d1d1f]">
            Customer Information Form Builder
          </p>
          <p className="mt-0.5 text-[11.5px] text-[#6e6e73]">
            Control default open/collapsed state, field sequence, visibility, and required fields.
          </p>
        </div>
        <span className="shrink-0 text-[11.5px] font-medium text-[#6e6e73] tabular-nums">
          {fields.filter((f) => f.enabled).length} active
        </span>
      </div>

      {/* Expand / Collapse Default Toggle */}
      <button
        type="button"
        role="switch"
        aria-checked={resolved.defaultExpanded}
        onClick={() =>
          commit({ ...resolved, defaultExpanded: !resolved.defaultExpanded })
        }
        className="flex min-h-[46px] w-full items-center justify-between gap-3 rounded-[11px] border border-[#e5e5ea] bg-[#fafafc] px-3.5 py-2.5 text-left cursor-pointer hover:bg-[#f2f2f6]"
      >
        <div className="min-w-0">
          <p className="text-[13.5px] font-semibold text-[#1d1d1f]">
            Open form automatically (Expanded)
          </p>
          <p className="text-[11.5px] text-[#6e6e73]">
            {resolved.defaultExpanded
              ? 'Form opens expanded so customers see all fields immediately'
              : 'Form stays collapsed until customer taps "Add"'}
          </p>
        </div>
        <span
          aria-hidden="true"
          className={`relative h-[24px] w-[44px] shrink-0 rounded-full transition-colors ${
            resolved.defaultExpanded ? 'bg-[#0071e3]' : 'bg-[#d2d2d7]'
          }`}
        >
          <span
            className={`absolute top-[2px] h-[20px] w-[20px] rounded-full bg-white shadow-sm transition-transform ${
              resolved.defaultExpanded ? 'translate-x-[22px]' : 'translate-x-[2px]'
            }`}
          />
        </span>
      </button>

      {/* Optional Custom Form Title */}
      <div>
        <label className="block text-[12px] font-medium text-[#424245]">
          Form Header Label (optional)
        </label>
        <input
          type="text"
          maxLength={80}
          placeholder="e.g. Customer & Event Details"
          value={resolved.sectionTitle ?? ''}
          onChange={(e) => commit({ ...resolved, sectionTitle: e.target.value })}
          className="mt-1 h-[38px] w-full rounded-[9px] border border-[#d2d2d7] bg-white px-3 text-[13.5px] text-[#1d1d1f] focus:border-[#0071e3] focus:outline-none"
        />
      </div>

      {/* Quick Presets */}
      <div className="space-y-1.5">
        <p className="text-[12px] font-medium text-[#424245]">Add Fields</p>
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
                onClick={() => addCustomField(preset)}
                className="inline-flex h-[30px] items-center gap-1 rounded-[7px] border border-[#d2d2d7] bg-white px-2.5 text-[11.5px] font-medium text-[#1d1d1f] hover:bg-[#f2f2f6] disabled:opacity-40 cursor-pointer"
              >
                <Plus className="h-3 w-3" aria-hidden="true" />
                <span>{preset.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            disabled={!canAdd}
            onClick={() => addCustomField()}
            className="inline-flex h-[30px] items-center gap-1 rounded-[7px] bg-[#1d1d1f] px-2.5 text-[11.5px] font-semibold text-white hover:opacity-90 disabled:opacity-40 cursor-pointer"
          >
            <Plus className="h-3 w-3" aria-hidden="true" />
            <span>Custom Field</span>
          </button>
        </div>
      </div>

      {/* Ordered Field List (All Built-in + Custom in Sequence) */}
      <div className="space-y-2">
        <p className="text-[12px] font-medium text-[#424245]">
          Field Sequence &amp; Visibility
        </p>
        {fields.map((field, idx) => (
          <div
            key={field.id}
            className={`rounded-[12px] border p-3 space-y-2.5 transition-opacity ${
              field.enabled
                ? 'border-[#e5e5ea] bg-[#fafafc]'
                : 'border-[#ececef] bg-[#f5f5f7] opacity-65'
            }`}
          >
            <div className="flex flex-wrap items-center gap-1.5">
              {/* Reorder arrows */}
              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => moveField(idx, -1)}
                  aria-label="Move up"
                  className="inline-flex h-[30px] w-[28px] items-center justify-center rounded-[6px] border border-[#d2d2d7] bg-white text-[#1d1d1f] hover:bg-[#f2f2f6] disabled:opacity-35 cursor-pointer"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === fields.length - 1}
                  onClick={() => moveField(idx, 1)}
                  aria-label="Move down"
                  className="inline-flex h-[30px] w-[28px] items-center justify-center rounded-[6px] border border-[#d2d2d7] bg-white text-[#1d1d1f] hover:bg-[#f2f2f6] disabled:opacity-35 cursor-pointer"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
              </div>

              <input
                type="text"
                maxLength={60}
                placeholder="Field label"
                value={field.label}
                onChange={(e) => updateField(field.id, { label: e.target.value })}
                className="h-[34px] flex-1 min-w-[130px] rounded-[8px] border border-[#d2d2d7] bg-white px-2.5 text-[13px] font-medium text-[#1d1d1f] focus:border-[#0071e3] focus:outline-none"
              />

              {field.kind === 'custom' && (
                <select
                  value={field.type ?? 'text'}
                  onChange={(e) =>
                    updateField(field.id, {
                      type: e.target.value as CustomerInfoFieldType,
                    })
                  }
                  className="h-[34px] rounded-[8px] border border-[#d2d2d7] bg-white px-2 text-[12px] text-[#1d1d1f] focus:border-[#0071e3] focus:outline-none"
                >
                  <option value="text">Short Text</option>
                  <option value="textarea">Long Text Box</option>
                  <option value="tel">Phone</option>
                  <option value="number">Number</option>
                  <option value="date">Date</option>
                  <option value="select">Dropdown</option>
                  <option value="radio">Single Choice Options</option>
                  <option value="checkbox">Multi-Choice Options</option>
                </select>
              )}

              {field.kind === 'custom' && (
                <button
                  type="button"
                  aria-label="Remove field"
                  onClick={() => removeCustomField(field.id)}
                  className="p-1.5 text-[#d70015] hover:bg-[#fff2f2] rounded-[7px] cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {field.kind === 'custom' &&
              (field.type === 'select' ||
                field.type === 'radio' ||
                field.type === 'checkbox') ? (
                <input
                  type="text"
                  placeholder="Options separated by comma (e.g. Morning, Evening)"
                  value={(field.options ?? []).join(', ')}
                  onChange={(e) =>
                    updateField(field.id, {
                      options: e.target.value
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean),
                    })
                  }
                  className="h-[32px] flex-1 min-w-[160px] rounded-[8px] border border-[#d2d2d7] bg-white px-2.5 text-[12px] text-[#1d1d1f] focus:border-[#0071e3] focus:outline-none"
                />
              ) : field.id !== 'date' && field.id !== 'mealSlot' ? (
                <input
                  type="text"
                  maxLength={80}
                  placeholder="Placeholder hint (optional)"
                  value={field.placeholder ?? ''}
                  onChange={(e) =>
                    updateField(field.id, { placeholder: e.target.value })
                  }
                  className="h-[32px] flex-1 min-w-[150px] rounded-[8px] border border-[#d2d2d7] bg-white px-2.5 text-[12px] text-[#1d1d1f] focus:border-[#0071e3] focus:outline-none"
                />
              ) : (
                <span className="flex-1 text-[11.5px] text-[#6e6e73]">
                  Built-in {field.id === 'date' ? 'date picker' : 'meal selector'}
                </span>
              )}

              <label className="inline-flex items-center gap-1.5 rounded-[7px] border border-[#d2d2d7] bg-white px-2.5 h-[32px] text-[11.5px] font-medium text-[#1d1d1f] cursor-pointer">
                <input
                  type="checkbox"
                  checked={field.enabled}
                  onChange={(e) =>
                    updateField(field.id, { enabled: e.target.checked })
                  }
                  className="h-3.5 w-3.5 accent-[#0071e3]"
                />
                <span>Show</span>
              </label>

              <label className="inline-flex items-center gap-1.5 rounded-[7px] border border-[#d2d2d7] bg-white px-2.5 h-[32px] text-[11.5px] font-medium text-[#1d1d1f] cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!field.enabled}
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
    </div>
  );
}
