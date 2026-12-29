import { Dict } from './i18n';
import { PlaneId, SystemId } from './CellGenerator';

export interface PanelProps {
  t: Dict;
  system: SystemId; supercell: number; plane: PlaneId;
  polyhedron: boolean; cellFrame: boolean;
  representation: 'ballstick' | 'spacefill';
  onSystem: (s: SystemId) => void;
  onSupercell: (n: number) => void;
  onPlane: (p: PlaneId) => void;
  onPolyhedron: (v: boolean) => void;
  onCellFrame: (v: boolean) => void;
  onRepresentation: (r: 'ballstick' | 'spacefill') => void;
  onProbe: () => void; onClear: () => void;
}

function Switch(props: { testid: string; checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button className="switch" data-testid={props.testid} role="switch"
      aria-checked={props.checked} aria-label={props.label}
      onClick={() => props.onChange(!props.checked)} />
  );
}

export default function LatticePanel(p: PanelProps) {
  const t = p.t;
  return (
    <aside className="panel">
      <section className="sec">
        <h2><b>01</b>{t.secSystem}</h2>
        <div className="struct-list" role="group" aria-label="crystal system">
          <button className="struct" data-testid="sys-cubic" aria-pressed={p.system === 'cubic-nacl'}
            onClick={() => p.onSystem('cubic-nacl')}>
            <span className="motif cubic" />
            <span><span className="nm">{t.cubicName}</span>
              <span className="ds">{t.cubicDesc}</span></span>
            <span className="fm">NaCl</span>
          </button>
          <button className="struct" data-testid="sys-hex" aria-pressed={p.system === 'hex-wurtzite'}
            onClick={() => p.onSystem('hex-wurtzite')}>
            <span className="motif hex" />
            <span><span className="nm">{t.hexName}</span>
              <span className="ds">{t.hexDesc}</span></span>
            <span className="fm">ZnS</span>
          </button>
        </div>
      </section>

      <section className="sec">
        <h2><b>02</b>{t.secSuper}</h2>
        <div className="seg wide" role="group" aria-label="supercell">
          {[1, 2, 3].map(n => (
            <button key={n} data-testid={`super-${n}`} aria-pressed={p.supercell === n}
              onClick={() => p.onSupercell(n)}>{n}×{n}×{n}</button>
          ))}
        </div>
      </section>

      <section className="sec">
        <h2><b>03</b>{t.secPlane}</h2>
        <div className="seg wide" role="group" aria-label="miller plane">
          {(['100', '110', '111'] as PlaneId[]).map(pl => (
            <button key={pl} data-testid={`plane-${pl}`} aria-pressed={p.plane === pl}
              onClick={() => p.onPlane(pl)}>({pl})</button>
          ))}
        </div>
        <p className="hint">{t.planeHint}</p>
      </section>

      <section className="sec">
        <h2><b>04</b>{t.secShow}</h2>
        <div className="row">
          <label>{t.polyhedron}</label>
          <Switch testid="poly-toggle" label={t.polyhedron}
            checked={p.polyhedron} onChange={p.onPolyhedron} />
        </div>
        <div className="row">
          <label>{t.cellFrame}</label>
          <Switch testid="cell-toggle" label={t.cellFrame}
            checked={p.cellFrame} onChange={p.onCellFrame} />
        </div>
        <div className="row row-stack">
          <label>{t.representation}</label>
          <span className="seg" role="group" aria-label="representation">
            <button data-testid="repr-ballstick" aria-pressed={p.representation === 'ballstick'}
              onClick={() => p.onRepresentation('ballstick')}>{t.ballstick}</button>
            <button data-testid="repr-spacefill" aria-pressed={p.representation === 'spacefill'}
              onClick={() => p.onRepresentation('spacefill')}>{t.spacefill}</button>
          </span>
        </div>
      </section>

      <section className="sec">
        <h2><b>05</b>{t.secProbe}</h2>
        <div className="row" style={{ justifyContent: 'flex-start', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn" data-testid="probe-center" onClick={p.onProbe}>{t.probeBtn}</button>
          <button className="btn" data-testid="probe-clear" onClick={p.onClear}>{t.clearBtn}</button>
        </div>
        <p className="hint">{t.probeHint}</p>
      </section>

      <div className="legend" data-testid="legend">
        {p.system === 'cubic-nacl' ? (
          <>
            <span><i className="dot" style={{ background: '#7c5cbf' }} />{t.legendNa}</span>
            <span><i className="dot" style={{ background: '#3f9e57' }} />{t.legendCl}</span>
          </>
        ) : (
          <>
            <span><i className="dot" style={{ background: '#16697a' }} />{t.legendZn}</span>
            <span><i className="dot" style={{ background: '#e0a458' }} />{t.legendS}</span>
          </>
        )}
        <span><i className="dot" style={{ background: '#d96c1e' }} />({p.plane}) {t.legendSection}</span>
        <span><i className="dot" style={{ background: '#9a8a6d' }} />{t.legendBond}</span>
      </div>
    </aside>
  );
}
