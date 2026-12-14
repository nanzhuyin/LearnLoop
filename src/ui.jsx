import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Stack } from '@astryxdesign/core/Stack';
import { BookOpen, ClipboardCheck, Compass, GitFork, ScanLine, Sparkles, TrendingUp } from 'lucide-react';
import { ALL_NOTES } from './course.mjs';

export const AGENT_ICONS = [ScanLine, Compass, Sparkles, ClipboardCheck, TrendingUp];
export const AGENT_COLORS = ['purple', 'blue', 'mint', 'gold', 'purple'];

export function Action({ icon: Icon, appearance = 'secondary', children, ...props }) {
  return (
    <Stack as="span" className={`action action--${appearance}`}>
      <Button
        label={children}
        variant={appearance === 'primary' || appearance === 'mint' ? 'primary' : appearance}
        icon={Icon ? <Icon size="1rem" aria-hidden="true" strokeWidth={1.85} /> : undefined}
        {...props}
      />
    </Stack>
  );
}

export function IconTile({ icon: Icon, color = 'purple', small = false }) {
  return (
    <Stack as="span" className={`icon-tile icon-tile--${color}${small ? ' icon-tile--small' : ''}`}>
      <Icon aria-hidden="true" size={small ? '1rem' : '1.18rem'} strokeWidth={1.8} />
    </Stack>
  );
}

export function Chip({ children, variant = 'neutral' }) {
  return <Badge label={children} variant={variant} />;
}

export function PageIntro({ title, description, children }) {
  return (
    <header className="page-intro">
      <Stack>
        <h1>{title}</h1>
        <p>{description}</p>
      </Stack>
      {children}
    </header>
  );
}

export function Panel({ children, className = '', as = 'section' }) {
  return <Stack as={as} className={`panel ${className}`}>{children}</Stack>;
}

export function panelHeading(tag, title, description) {
  const Heading = tag;
  return <Stack className="panel-heading"><Heading>{title}</Heading>{description && <p>{description}</p>}</Stack>;
}

export function Sources({ ids }) {
  return (
    <ul className="cite-list" aria-label="Sources">
      {ids.map(id => {
        const note = ALL_NOTES.find(source => source.id === id);
        if (!note) return null;
        return (
          <li key={id}>
            <a href={note.url} target="_blank" rel="noreferrer">
              <BookOpen size="0.84rem" aria-hidden="true" /> {note.source}
            </a>
          </li>
        );
      })}
    </ul>
  );
}

export function Brand() {
  return (
    <Stack as="span" className="brand-mark">
      <GitFork size="1.3rem" aria-hidden="true" strokeWidth={2.35} />
    </Stack>
  );
}
