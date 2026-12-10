import { COLORS } from '../lib/draw';

const LEGEND: { color: string; symbol: string; title: string; desc: string }[] = [
  { color: COLORS.start, symbol: '●', title: 'START', desc: 'точка старта' },
  { color: COLORS.finish, symbol: '▦', title: 'FINISH', desc: 'финишный створ (шахматная клетка)' },
  { color: COLORS.gate, symbol: '⌒', title: 'Гейт G1…', desc: 'номерные ворота, ширина в метрах' },
  { color: COLORS.diveGate, symbol: '▼', title: 'Дайв-гейт / арка', desc: 'проход с потерей высоты (H+ → LOW)' },
  { color: COLORS.flagBlue, symbol: '⚑', title: 'Флаги / пилоны', desc: 'змейка slalom (синие/жёлтые)' },
  { color: COLORS.gap, symbol: '⇓', title: 'Гэп', desc: 'прыжок / drop с перепадом высоты' },
  { color: COLORS.pylon, symbol: '▲', title: 'Пилон', desc: 'разворот / hairpin-точка' },
  { color: COLORS.arrow, symbol: '➤', title: 'Стрелки', desc: 'направление полёта по трассе' },
  { color: COLORS.gridText, symbol: '#', title: 'Сетка', desc: 'масштаб в метрах + линейка' },
];

export default function Legend() {
  return (
    <section className="osd-panel p-4">
      <div className="osd-label">☰ Легенда схемы</div>
      <ul className="space-y-1.5">
        {LEGEND.map((l) => (
          <li key={l.title} className="flex items-start gap-2 text-[11px] leading-snug">
            <span
              className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded bg-osd-card font-bold"
              style={{ color: l.color }}
            >
              {l.symbol}
            </span>
            <span>
              <b style={{ color: l.color }}>{l.title}</b>{' '}
              <span className="text-osd-dim">— {l.desc}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
