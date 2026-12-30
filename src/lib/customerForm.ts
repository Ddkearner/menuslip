import type {
  CatererConfig,
  CustomerFormConfig,
  CustomerFormFieldConfig,
  CustomerInfoField,
} from '../types/menuslip';

export const DEFAULT_BUILTIN_FORM_FIELDS: CustomerFormFieldConfig[] = [
  { id: 'date', kind: 'builtin', label: 'Event Date', enabled: true, required: false },
  { id: 'location', kind: 'builtin', label: 'Location / Venue', enabled: true, required: false, placeholder: 'Area or venue' },
  { id: 'mealSlot', kind: 'builtin', label: 'Meal Time', enabled: true, required: false },
  { id: 'occasion', kind: 'builtin', label: 'Occasion', enabled: true, required: false, placeholder: 'e.g. Housewarming, Birthday, Office Lunch' },
  { id: 'notes', kind: 'builtin', label: 'Special Requests / Notes', enabled: true, required: false, placeholder: 'e.g. Serving at 1 PM, less spicy for elders, separate Jain counter' },
];

export function resolveCustomerFormConfig(config: Pick<CatererConfig, 'customerFormConfig' | 'customInfoFields'>): CustomerFormConfig {
  const legacyCustom = config.customInfoFields ?? [];

  if (config.customerFormConfig && Array.isArray(config.customerFormConfig.fields)) {
    const existingIds = new Set(config.customerFormConfig.fields.map((f) => f.id));
    // Ensure any built-in field missing from an older saved config is still present (disabled if not added)
    const missingBuiltins = DEFAULT_BUILTIN_FORM_FIELDS.filter((b) => !existingIds.has(b.id)).map(
      (b) => ({ ...b, enabled: false })
    );
    // Merge any legacy custom fields not yet in customerFormConfig
    const missingCustom: CustomerFormFieldConfig[] = legacyCustom
      .filter((c) => !existingIds.has(c.id))
      .map((c) => ({
        id: c.id,
        kind: 'custom',
        label: c.label,
        enabled: true,
        required: Boolean(c.required),
        type: c.type,
        placeholder: c.placeholder,
        options: c.options,
      }));

    return {
      defaultExpanded: Boolean(config.customerFormConfig.defaultExpanded),
      sectionTitle: config.customerFormConfig.sectionTitle,
      fields: [...config.customerFormConfig.fields, ...missingCustom, ...missingBuiltins],
    };
  }

  const customAsItems: CustomerFormFieldConfig[] = legacyCustom.map((c) => ({
    id: c.id,
    kind: 'custom',
    label: c.label,
    enabled: true,
    required: Boolean(c.required),
    type: c.type,
    placeholder: c.placeholder,
    options: c.options,
  }));

  // Default order preserves existing UX: Date, Location, Meal Time, Occasion, [Custom Fields], Notes
  const defaults = DEFAULT_BUILTIN_FORM_FIELDS;
  return {
    defaultExpanded: customAsItems.length > 0,
    fields: [
      { ...defaults[0] },
      { ...defaults[1] },
      { ...defaults[2] },
      { ...defaults[3] },
      ...customAsItems,
      { ...defaults[4] },
    ],
  };
}

export function extractLegacyCustomFields(fields: CustomerFormFieldConfig[]): CustomerInfoField[] {
  return fields
    .filter((f) => f.kind === 'custom' && f.enabled && f.label.trim().length > 0)
    .map((f) => ({
      id: f.id,
      label: f.label.trim(),
      type: f.type ?? 'text',
      ...(f.placeholder ? { placeholder: f.placeholder } : {}),
      ...((f.type === 'select' || f.type === 'radio' || f.type === 'checkbox') && f.options
        ? { options: f.options }
        : {}),
      required: Boolean(f.required),
    }));
}
