'use client'

import { useState } from 'react'
import { Check } from 'lucide-react'
import { ensureAccessible, normalizeHex, themeForType } from '@/lib/themes'

type Props = { eventType: string; style?: string; value: string; onChange: (hex: string) => void }

export default function AccentPicker({ eventType, style, value, onChange }: Props) {
  const theme = themeForType(eventType, style)
  const [draft, setDraft] = useState('')
  const [hint, setHint] = useState('')
  const current = value || theme.defaultAccent
  const inPalette = theme.accentPalette.includes(current)

  function applyCustom(raw: string) {
    setDraft(raw)
    const hex = normalizeHex(raw)
    if (!hex) { setHint(''); return }
    const fixed = ensureAccessible(hex, [theme.bg])
    onChange(fixed.hex === theme.defaultAccent ? '' : fixed.hex)
    setHint(fixed.adjusted ? `Darkened to ${fixed.hex} so text and buttons stay readable (4.5:1 contrast).` : '')
  }

  return <div className="accent-picker">
    <p className="accent-note"><strong>{theme.label} theme</strong> — layout, artwork, fonts and wording are fixed. You can change only the accent colour.</p>
    <div className="accent-swatches" role="group" aria-label="Accent colour">
      {theme.accentPalette.map((hex) => {
        const on = current === hex
        return <button key={hex} type="button" className={`accent-swatch ${on ? 'on' : ''}`} style={{ background: hex }} aria-label={`Accent ${hex}`} aria-pressed={on}
          onClick={() => { onChange(hex === theme.defaultAccent ? '' : hex); setDraft(''); setHint('') }}>{on && <Check size={18} color="#fff" />}</button>
      })}
      <label className={`accent-swatch custom ${!inPalette ? 'on' : ''}`} style={!inPalette ? { background: current } : undefined} title="Custom colour">
        {!inPalette ? <Check size={18} color="#fff" /> : <span>+</span>}
        <input type="color" value={current} onChange={(e) => applyCustom(e.target.value)} aria-label="Pick a custom colour" />
      </label>
    </div>
    <label className="accent-hex">Custom hex <input value={draft} onChange={(e) => applyCustom(e.target.value)} placeholder="#9a4a5f" maxLength={7} spellCheck={false} /></label>
    {hint && <p className="accent-hint" role="status">{hint}</p>}
    <input type="hidden" name="accent_color" value={value} />
    <span className="accent-preview" style={{ background: current }}>Confirm my RSVP</span>
  </div>
}
