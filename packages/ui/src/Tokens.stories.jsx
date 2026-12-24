import { colorTokens, designTokens, semanticColorTokens } from './tokens.js'
import { patterns } from './patterns.js'

export default {
  title: 'Foundations/Tokens',
  parameters: {
    docs: {
      description: {
        component:
          'The Pathway palette, semantic colours, type, spacing, radius, shadow and motion. Semantic colours are CSS variables that switch with `.dark` or `[data-theme="dark"]`; use the toolbar Theme switch to compare.',
      },
    },
  },
}

export const ColorScales = {
  render: () => (
    <div className="grid gap-6">
      {Object.entries(colorTokens).map(([name, shades]) => (
        <section key={name}>
          <h2 className="mb-2 font-semibold capitalize">{name}</h2>
          <ul className="flex flex-wrap gap-2">
            {Object.entries(shades).map(([step, color]) => (
              <li className="grid w-20 gap-1 text-xs" key={step}>
                <span
                  aria-hidden="true"
                  className="h-12 rounded-lg border border-border"
                  style={{ backgroundColor: color }}
                />
                <span>
                  {step} <code>{color}</code>
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  ),
}

export const SemanticColors = {
  render: () => (
    <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {Object.keys(semanticColorTokens).map((name) => (
        <li className="flex items-center gap-3 rounded-control border border-border p-3" key={name}>
          <span
            aria-hidden="true"
            className="h-10 w-10 shrink-0 rounded-lg border border-border"
            style={{ backgroundColor: `rgb(var(--pathway-${name}))` }}
          />
          <code className="text-sm">{name}</code>
        </li>
      ))}
    </ul>
  ),
}

export const Typography = {
  render: () => (
    <div className="grid gap-4 text-text-primary">
      <p className="font-heading text-3xl font-bold">The Pathway to opportunity</p>
      <p className="font-sans text-lg">Andhra Pradesh Tribal Youth Opportunity Portal</p>
      <p className="font-telugu text-lg" lang="te">
        ప్రతి గిరిజన యువతకు. ప్రతి అవకాశం. ఒకే వేదిక.
      </p>
      <p className="font-devanagari text-lg" lang="hi">
        हर आदिवासी युवा। हर अवसर। एक मंच।
      </p>
      <p className="text-sm text-text-secondary">
        Headings: {designTokens.fontFamily.heading.join(', ')}. Body:{' '}
        {designTokens.fontFamily.sans.join(', ')}.
      </p>
    </div>
  ),
}

export const SpacingRadiusShadow = {
  render: () => (
    <div className="grid gap-8">
      <section>
        <h2 className="mb-3 font-semibold">Spacing</h2>
        <ul className="grid gap-2">
          {['1', '2', '3', '4', '6', '8', '12'].map((step) => (
            <li className="flex items-center gap-3 text-sm" key={step}>
              <code className="w-24">space-{step}</code>
              <span
                aria-hidden="true"
                className="h-3 rounded bg-accent"
                style={{ width: `var(--pathway-space-${step})` }}
              />
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2 className="mb-3 font-semibold">Radius and shadow</h2>
        <div className="flex flex-wrap gap-4">
          {['control', 'card', 'panel'].map((radius) => (
            <div
              className="grid h-24 w-32 place-items-center border border-border bg-surface-raised text-sm shadow-card"
              key={radius}
              style={{ borderRadius: `var(--pathway-radius-${radius})` }}
            >
              {radius}
            </div>
          ))}
        </div>
      </section>
    </div>
  ),
}

export const Motion = {
  render: () => (
    <ul className="grid gap-2 text-sm">
      {Object.entries(designTokens.transitionDuration).map(([name, value]) => (
        <li key={name}>
          <code>duration-{name}</code>: {value}
        </li>
      ))}
      <li>
        <code>ease-pathway</code>: {designTokens.transitionTimingFunction.pathway}
      </li>
      <li>All motion is reduced to near zero when the user prefers reduced motion.</li>
    </ul>
  ),
}

export const LineArtPatterns = {
  render: () => (
    <div className="grid gap-4 sm:grid-cols-3">
      {Object.entries(patterns).map(([name, src]) => (
        <figure className="rounded-card border border-border bg-surface-muted p-3" key={name}>
          <img alt="" className="h-28 w-full object-cover" src={src} />
          <figcaption className="mt-2 text-sm font-semibold">{name}</figcaption>
        </figure>
      ))}
    </div>
  ),
  parameters: {
    docs: {
      description: {
        story: 'Decorative line art for EmptyState and PageHeader only. Never behind body text.',
      },
    },
  },
}
