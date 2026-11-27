export const CUSTOMER_FIELD_GROUPS = [
  {
    title: 'Customer profile',
    description: 'Basic personal and financial details',
    fields: [
      { name: 'age', label: 'Age', type: 'number', min: 1, step: 1, placeholder: 'e.g. 42' },
      {
        name: 'job',
        label: 'Occupation',
        type: 'select',
        options: [
          'admin.',
          'blue-collar',
          'entrepreneur',
          'housemaid',
          'management',
          'retired',
          'self-employed',
          'services',
          'student',
          'technician',
          'unemployed',
          'unknown',
        ],
      },
      {
        name: 'marital',
        label: 'Marital status',
        type: 'select',
        options: ['divorced', 'married', 'single'],
      },
      {
        name: 'education',
        label: 'Education',
        type: 'select',
        options: ['primary', 'secondary', 'tertiary', 'unknown'],
      },
    ],
  },
  {
    title: 'Banking details',
    description: 'Current account and loan information',
    fields: [
      {
        name: 'balance',
        label: 'Account balance',
        type: 'number',
        step: 'any',
        placeholder: 'e.g. 1250',
        helper: 'May be positive or negative',
      },
      {
        name: 'default',
        label: 'Credit in default',
        type: 'select',
        options: ['no', 'yes'],
      },
      {
        name: 'housing',
        label: 'Housing loan',
        type: 'select',
        options: ['no', 'yes'],
      },
      {
        name: 'loan',
        label: 'Personal loan',
        type: 'select',
        options: ['no', 'yes'],
      },
    ],
  },
  {
    title: 'Contact details',
    description: 'Information about the current outreach',
    fields: [
      {
        name: 'contact',
        label: 'Contact method',
        type: 'select',
        options: ['cellular', 'telephone', 'unknown'],
      },
      {
        name: 'day',
        label: 'Contact day of month',
        type: 'number',
        min: 1,
        max: 31,
        step: 1,
        placeholder: '1–31',
      },
      {
        name: 'month',
        label: 'Contact month',
        type: 'select',
        options: ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'],
      },
    ],
  },
  {
    title: 'Previous contact history',
    description: 'Historical campaign details, when available',
    fields: [
      {
        name: 'pdays',
        label: 'Days since previous contact',
        type: 'number',
        min: 0,
        step: 1,
        placeholder: '999 if never contacted',
        helper: 'Enter 999 if this customer has never been contacted.',
      },
      {
        name: 'previous',
        label: 'Previous contacts',
        type: 'number',
        min: 0,
        step: 1,
        placeholder: 'e.g. 0',
      },
      {
        name: 'poutcome',
        label: 'Previous campaign outcome',
        type: 'select',
        options: ['failure', 'other', 'success', 'unknown'],
      },
    ],
  },
]

export const NUMERIC_FIELDS = new Set([
  'age',
  'balance',
  'day',
  'pdays',
  'previous',
])
