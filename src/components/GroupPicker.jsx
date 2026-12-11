import { useState } from 'react';
import { useStore } from '../store';
import Icon from './Icon';
import { MUSCLE_GROUPS, groupLabel, groupOf } from '../training';
import { textKey } from '../utils';

/**
 * Hareketin kas grubu: küçük bir düğme, dokununca gruplar açılır. Seçim hareket adına bağlı saklanır,
 * yani aynı hareketin her kaydında ve programda geçerli olur. Seçilmemişse addan tahmin gösterilir.
 */
export default function GroupPicker({ name }) {
  const { data, update } = useStore();
  const [open, setOpen] = useState(false);
  const key = textKey(name);
  if (!key) return null;
  const current = groupOf(name, data.exerciseGroups);

  const choose = (g) => {
    update((d) => ({ exerciseGroups: { ...d.exerciseGroups, [key]: g } }));
    setOpen(false);
  };

  return (
    <>
      <button type="button" className="chip-btn" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={`Kas grubu: ${groupLabel(current)}`}>
        {groupLabel(current)}
        <Icon name={open ? 'up' : 'down'} />
      </button>
      {open && (
        <div className="group-options">
          {MUSCLE_GROUPS.map(([g, label]) => (
            <button key={g} type="button" className={g === current ? 'on' : undefined} onClick={() => choose(g)}>
              {label}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
