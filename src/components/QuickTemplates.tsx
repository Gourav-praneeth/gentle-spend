import { Plus, X } from 'lucide-react'
import { formatMoney } from '../lib/money'
import { deleteQuickTemplate } from '../lib/repository'
import type { QuickTemplate } from '../lib/types'

export function QuickTemplates({ templates, currency, onUse, onChanged }: { templates: QuickTemplate[]; currency: string; onUse: (template: QuickTemplate) => void; onChanged: () => Promise<void> }) {
  if (!templates.length) return null
  return <section className="quick-templates" aria-labelledby="quick-templates-title"><div><h2 id="quick-templates-title">Quick add</h2><span>Saved on this device</span></div><div className="quick-template-list">{templates.map((template) => <div className="quick-template" key={template.id}><button aria-label={`Use ${template.merchant} template`} onClick={() => onUse(template)} type="button"><Plus size={15} /><span><strong>{template.merchant}</strong><small>{formatMoney(template.amountMinor, currency)}</small></span></button><button aria-label={`Remove ${template.merchant} template`} onClick={async () => { await deleteQuickTemplate(template.id); await onChanged() }} type="button"><X size={14} /></button></div>)}</div></section>
}
