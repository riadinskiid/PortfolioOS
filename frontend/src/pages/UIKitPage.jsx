import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Badge, CritBadge, StatusDot, ScoreChip, ScoreBar, Spinner, Btn, Input, Select, Textarea, Banner, Modal, Empty, toast } from '../components/ui.jsx'

function Section({ title, children }) {
  return (
    <div style={{ marginBottom:'32px' }}>
      <h2 style={{ fontSize:'16px', fontWeight:700, marginBottom:'14px', paddingBottom:'8px', borderBottom:'1px solid var(--border-subtle)', color:'var(--accent-hover)' }}>{title}</h2>
      {children}
    </div>
  )
}

function PropTable({ rows }) {
  return (
    <table style={{ width:'100%', fontSize:'12px', borderCollapse:'collapse', marginTop:'10px' }}>
      <thead>
        <tr style={{ background:'var(--surface2)' }}>
          {['Prop','Type','Default','Description'].map(h => (
            <th key={h} style={{ padding:'6px 10px', textAlign:'left', fontWeight:600, color:'var(--text-muted)', fontSize:'10px', textTransform:'uppercase', letterSpacing:'.05em', borderBottom:'1px solid var(--border)' }}>{h}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r,i) => (
          <tr key={i} style={{ borderBottom:'1px solid var(--border-subtle)' }}>
            <td style={{ padding:'5px 10px', fontFamily:'var(--font-mono)', color:'var(--accent-hover)' }}>{r[0]}</td>
            <td style={{ padding:'5px 10px', fontFamily:'var(--font-mono)', color:'var(--text-muted)' }}>{r[1]}</td>
            <td style={{ padding:'5px 10px', fontFamily:'var(--font-mono)', color:'var(--text-dim)' }}>{r[2]}</td>
            <td style={{ padding:'5px 10px', color:'var(--text-muted)' }}>{r[3]}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export function UIKitPage() {
  const [modalOpen, setModalOpen] = useState(false)
  const { t } = useTranslation()

  return (
    <div style={{ flex:1, overflowY:'auto' }}>
      <div style={{ padding:'20px 28px 16px', borderBottom:'1px solid var(--border)', position:'sticky', top:0, background:'var(--bg)', zIndex:10 }}>
        <div style={{ fontSize:'22px', fontWeight:700, letterSpacing:'-.4px' }}>{t('sidebar.ui_kit')}</div>
        <div style={{ fontSize:'12px', color:'var(--text-muted)', marginTop:'2px' }}>PortfolioOS UI Components</div>
      </div>

      <div style={{ padding:'24px 28px', maxWidth:'900px' }}>

        <Section title="Badge">
          <div style={{ display:'flex', gap:'8px', flexWrap:'wrap', marginBottom:'12px' }}>
            <Badge>Default</Badge>
            <Badge variant="accent">Accent</Badge>
            <Badge variant="success">Success</Badge>
            <Badge variant="warning">Warning</Badge>
            <Badge variant="danger">Danger</Badge>
            <Badge variant="high">High</Badge>
            <Badge variant="info">Info</Badge>
          </div>
          <PropTable rows={[
            ['children','ReactNode','—','Content'],
            ['variant','string','"default"','"default" | "accent" | "success" | "warning" | "danger" | "high" | "info"'],
          ]} />
        </Section>

        <Section title="CritBadge">
          <div style={{ display:'flex', gap:'8px', flexWrap:'wrap', marginBottom:'12px' }}>
            <CritBadge value="very-high" />
            <CritBadge value="high" />
            <CritBadge value="medium" />
            <CritBadge value="low" />
          </div>
          <PropTable rows={[
            ['value','string','—','"very-high" | "high" | "medium" | "low"'],
          ]} />
        </Section>

        <Section title="StatusDot">
          <div style={{ display:'flex', gap:'16px', alignItems:'center', marginBottom:'12px' }}>
            {['backlog','in-progress','done','archived'].map(s => (
              <div key={s} style={{ display:'flex', alignItems:'center', gap:'6px' }}>
                <StatusDot status={s} />
                <span style={{ fontSize:'12px', color:'var(--text-muted)' }}>{s}</span>
              </div>
            ))}
          </div>
          <PropTable rows={[
            ['status','string','—','"backlog" | "in-progress" | "done" | "archived"'],
          ]} />
        </Section>

        <Section title="ScoreChip & ScoreBar">
          <div style={{ display:'flex', gap:'20px', alignItems:'center', marginBottom:'12px' }}>
            <ScoreChip score={150} type="product" />
            <ScoreChip score={45} type="tech" />
            <ScoreChip score={2.5} type="risk" />
            <ScoreChip score={0} type="product" />
          </div>
          <div style={{ maxWidth:'400px', display:'flex', flexDirection:'column', gap:'8px', marginBottom:'12px' }}>
            <ScoreBar score={150} max={200} type="product" />
            <ScoreBar score={45} max={200} type="tech" />
            <ScoreBar score={8} max={200} type="risk" />
          </div>
          <PropTable rows={[
            ['score','number','—','RICE score value'],
            ['type','string','—','"product" | "tech" | "risk"'],
            ['max','number','100','Max value for bar width (ScoreBar only)'],
          ]} />
        </Section>

        <Section title="Spinner">
          <div style={{ display:'flex', gap:'20px', alignItems:'center', marginBottom:'12px' }}>
            <Spinner />
            <Spinner size="lg" />
          </div>
          <PropTable rows={[
            ['size','string','"md"','"md" (16px) | "lg" (28px)'],
          ]} />
        </Section>

        <Section title="Btn (Button)">
          <div style={{ display:'flex', gap:'8px', flexWrap:'wrap', marginBottom:'8px' }}>
            <Btn variant="primary">Primary</Btn>
            <Btn variant="outline">Outline</Btn>
            <Btn variant="ghost">Ghost</Btn>
            <Btn variant="danger">Danger</Btn>
            <Btn variant="success">Success</Btn>
          </div>
          <div style={{ display:'flex', gap:'8px', flexWrap:'wrap', marginBottom:'12px' }}>
            <Btn variant="primary" size="sm">Small</Btn>
            <Btn variant="primary" size="md">Medium</Btn>
            <Btn variant="primary" size="lg">Large</Btn>
            <Btn variant="primary" disabled>Disabled</Btn>
          </div>
          <PropTable rows={[
            ['variant','string','"outline"','"primary" | "outline" | "ghost" | "danger" | "success"'],
            ['size','string','"md"','"sm" | "md" | "lg" | "icon"'],
            ['disabled','boolean','false','Disable interaction'],
            ['onClick','function','—','Click handler'],
          ]} />
        </Section>

        <Section title="Input">
          <div style={{ display:'flex', flexDirection:'column', gap:'12px', maxWidth:'400px', marginBottom:'12px' }}>
            <Input label="Standard Input" placeholder="Type something..." />
            <Input label="With Hint" hint="Helpful hint text" placeholder="Value" />
            <Input label="With Error" error="This field is required" />
            <Input label="Monospace" mono placeholder="code-style" />
          </div>
          <PropTable rows={[
            ['label','string','—','Label text'],
            ['hint','string','—','Hint text below input'],
            ['error','string','—','Error text (replaces hint)'],
            ['mono','boolean','false','Monospace font'],
            ['...props','InputHTMLAttributes','—','All native input props'],
          ]} />
        </Section>

        <Section title="Select">
          <div style={{ maxWidth:'300px', marginBottom:'12px' }}>
            <Select label="Choose Option" hint="Pick one" options={[
              { value:'a', label:'Option A' },
              { value:'b', label:'Option B' },
              { value:'c', label:'Option C' },
            ]} />
          </div>
          <PropTable rows={[
            ['label','string','—','Label text'],
            ['hint','string','—','Hint text'],
            ['options','Array<{value, label}>','[]','Options list'],
            ['...props','SelectHTMLAttributes','—','All native select props'],
          ]} />
        </Section>

        <Section title="Textarea">
          <div style={{ maxWidth:'400px', marginBottom:'12px' }}>
            <Textarea label="Description" rows={4} placeholder="Enter detailed description..." hint="Supports multiline text" />
          </div>
          <PropTable rows={[
            ['label','string','—','Label text'],
            ['hint','string','—','Hint text'],
            ['rows','number','3','Textarea rows'],
            ['...props','TextareaHTMLAttributes','—','All native textarea props'],
          ]} />
        </Section>

        <Section title="Banner">
          <div style={{ display:'flex', flexDirection:'column', gap:'10px', marginBottom:'12px' }}>
            <Banner type="info"><span>i</span><span>This is an info banner.</span></Banner>
            <Banner type="warning"><span>!</span><span>This is a warning banner.</span></Banner>
            <Banner type="error"><span>x</span><span>This is an error banner.</span></Banner>
            <Banner type="success"><span>v</span><span>This is a success banner.</span></Banner>
          </div>
          <PropTable rows={[
            ['type','string','"info"','"info" | "warning" | "error" | "success"'],
            ['children','ReactNode','—','Content'],
          ]} />
        </Section>

        <Section title="Modal">
          <div style={{ marginBottom:'12px' }}>
            <Btn variant="primary" onClick={() => setModalOpen(true)}>Open Modal</Btn>
          </div>
          <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Example Modal" subtitle="This is a subtitle" width={420}>
            <p style={{ fontSize:'13px', color:'var(--text-muted)', marginBottom:'16px' }}>Modal content goes here. It scrolls if content exceeds 90vh.</p>
            <div style={{ display:'flex', justifyContent:'flex-end', gap:'10px' }}>
              <Btn onClick={() => setModalOpen(false)}>Cancel</Btn>
              <Btn variant="primary" onClick={() => { setModalOpen(false); toast('Action completed!') }}>Confirm</Btn>
            </div>
          </Modal>
          <PropTable rows={[
            ['open','boolean','—','Show/hide modal'],
            ['onClose','function','—','Close handler'],
            ['title','string','—','Modal title'],
            ['subtitle','string','—','Subtitle text'],
            ['width','number','520','Modal width (px)'],
            ['danger','boolean','false','Red top border'],
          ]} />
        </Section>

        <Section title="Empty">
          <div style={{ border:'1px solid var(--border)', borderRadius:'var(--r-xl)', overflow:'hidden', marginBottom:'12px' }}>
            <Empty icon="📭" title="Nothing here" sub="Try adding some content" action={<Btn variant="primary" size="sm">Add Item</Btn>} />
          </div>
          <PropTable rows={[
            ['icon','string','"📋"','Emoji icon'],
            ['title','string','—','Title text'],
            ['sub','string','—','Subtitle text'],
            ['action','ReactNode','—','Action button'],
          ]} />
        </Section>

        <Section title="Toast">
          <div style={{ display:'flex', gap:'8px', marginBottom:'12px' }}>
            <Btn variant="success" onClick={() => toast('Success message!')}>Success Toast</Btn>
            <Btn variant="danger" onClick={() => toast('Error occurred!', 'error')}>Error Toast</Btn>
            <Btn variant="outline" onClick={() => toast('Warning!', 'warning')}>Warning Toast</Btn>
          </div>
          <div style={{ fontSize:'12px', color:'var(--text-muted)' }}>
            <code style={{ fontFamily:'var(--font-mono)', background:'var(--surface2)', padding:'2px 6px', borderRadius:'3px' }}>toast(message, type?)</code> — type: "success" | "error" | "warning"
          </div>
        </Section>

      </div>
    </div>
  )
}
