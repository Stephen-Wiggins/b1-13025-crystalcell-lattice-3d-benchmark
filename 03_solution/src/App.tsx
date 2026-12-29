import { useEffect, useMemo, useRef, useState } from 'react';
import {
  SystemId, PlaneId, SYSTEMS, generate, planeSection, packingDensity,
  neighborsOf, centralCation,
} from './CellGenerator';
import { CrystalScene3D } from './CrystalScene3D';
import LatticePanel from './LatticePanel';
import { I18N, Lang } from './i18n';

export default function App() {
  const [lang, setLang] = useState<Lang>('zh');
  const [system, setSystem] = useState<SystemId>('cubic-nacl');
  const [supercell, setSupercell] = useState(2); // default 2x2x2 supercell
  const [plane, setPlane] = useState<PlaneId>('111');
  const [polyhedron, setPolyhedron] = useState(true);
  const [cellFrame, setCellFrame] = useState(true);
  const [representation, setRepresentation] = useState<'ballstick' | 'spacefill'>('ballstick');
  const [rotating, setRotating] = useState(
    () => !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches));
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [angle, setAngle] = useState(0.6);
  const holderRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<CrystalScene3D | null>(null);
  const t = I18N[lang];

  const model = useMemo(() => generate(system, supercell), [system, supercell]);
  const section = useMemo(() => planeSection(model, plane), [model, plane]);
  const packing = packingDensity(system);
  const def = SYSTEMS[system];
  const selected = selectedId != null && selectedId < model.atoms.length
    ? model.atoms[selectedId] : null;
  const selNeighbors = selected ? neighborsOf(model, selected.id) : [];

  useEffect(() => {
    if (!holderRef.current) return;
    const scene = new CrystalScene3D(holderRef.current);
    scene.onPick = id => setSelectedId(id);
    let last = 0;
    scene.onAngle = a => {
      const now = performance.now();
      if (now - last > 120) { last = now; setAngle(a); }
    };
    sceneRef.current = scene;
    return () => { scene.dispose(); sceneRef.current = null; };
  }, []);

  useEffect(() => {
    sceneRef.current?.setState({
      model, section, selectedId: selected ? selected.id : null,
      representation, cellFrame, polyhedron, rotating,
    });
  }, [model, section, selected, representation, cellFrame, polyhedron, rotating]);

  useEffect(() => { document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en'; }, [lang]);

  const switchSystem = (s: SystemId) => { setSystem(s); setSelectedId(null); };
  const switchSupercell = (n: number) => {
    const hadSel = selectedId != null;
    setSupercell(n);
    setSelectedId(hadSel ? centralCation(generate(system, n)) : null);
  };
  const elName = (el: string) =>
    el === 'Na' ? t.elNa : el === 'Cl' ? t.elCl : el === 'Zn' ? t.elZn : t.elS;

  return (
    <div id="app" data-testid="app"
      data-system={system} data-supercell={supercell} data-plane={plane}
      data-plane-offset={section.offset.toFixed(6)}
      data-section-count={section.sectionIds.length}
      data-planar-density={section.density.toFixed(6)}
      data-packing={packing.toFixed(6)}
      data-coordination={def.coordination}
      data-instance-count={model.instanceCount}
      data-basis-count={model.basisCount}
      data-atom-count={model.atoms.length}
      data-bond-count={model.bonds.length}
      data-polyhedron={polyhedron ? 'on' : 'off'}
      data-cell={cellFrame ? 'on' : 'off'}
      data-representation={representation}
      data-lang={lang} data-rotating={String(rotating)}
      data-angle={angle.toFixed(4)}
      data-selected={selected ? selected.element : 'none'}
      data-neighbors={selNeighbors.length}>
      <header>
        <div className="brand">
          <div className="mark" aria-hidden="true"><i /><i /><i /><i /><i /></div>
          <h1>{t.title}<span className="en">CrystalCell Lattice 3D</span></h1>
        </div>
        <p className="tagline">{t.tagline}</p>
        <div className="head-actions">
          <button className="btn primary" data-testid="rotate-toggle" aria-pressed={rotating}
            onClick={() => setRotating(r => !r)}>
            {rotating ? '❚❚ ' : '▶ '}{rotating ? t.pause : t.play}
          </button>
          <button className="btn" data-testid="lang-toggle"
            onClick={() => setLang(l => (l === 'zh' ? 'en' : 'zh'))}>
            {lang === 'zh' ? 'EN' : '中文'}
          </button>
        </div>
      </header>

      <main>
        <LatticePanel t={t} system={system} supercell={supercell} plane={plane}
          polyhedron={polyhedron} cellFrame={cellFrame} representation={representation}
          onSystem={switchSystem} onSupercell={switchSupercell} onPlane={setPlane}
          onPolyhedron={setPolyhedron} onCellFrame={setCellFrame}
          onRepresentation={setRepresentation}
          onProbe={() => setSelectedId(centralCation(model))}
          onClear={() => setSelectedId(null)} />

        <section className="stage" id="stage">
          <div id="gl" data-testid="viewport" ref={holderRef} />
          <div className="overlay ov-title">
            <div className="k">{system === 'cubic-nacl' ? t.cubicKicker : t.hexKicker}</div>
            <div className="t serif">{system === 'cubic-nacl' ? t.cubicName : t.hexName}</div>
            <div className="f">{system === 'cubic-nacl' ? t.cubicFormula : t.hexFormula}</div>
          </div>
          <div className="overlay ov-counts" data-testid="counts">
            <b>{model.instanceCount}</b> {t.mInstances} · {model.basisCount}×{supercell}³<br />
            <b>{model.atoms.length}</b> {t.atoms} · <b>{model.bonds.length}</b> {t.bonds}
          </div>
          <div className="overlay ov-hint">{t.dragHint}</div>
          <div className="overlay ov-bottom">
            <div className="info-card">
              <div className="h">{selected ? t.probeHead : t.glanceHead}</div>
              <div className="b" data-testid="info-body">
                {selected ? (
                  <>
                    <b>{elName(selected.element)}</b> · {t.coord} <b>{selNeighbors.length}</b> ·{' '}
                    {t.bondLen} <b>{def.cation}–{def.anion} {def.bondA.toFixed(2)} Å</b> ·{' '}
                    {t.geometry} <b>{def.geometry[lang]}</b>{' '}
                    <span style={{ opacity: 0.75 }}>({selNeighbors.length} {t.neighbors})</span>
                  </>
                ) : (
                  <>{system === 'cubic-nacl' ? t.cubicFact : t.hexFact} {t.noSel}</>
                )}
              </div>
            </div>
            <div className="metrics" data-testid="metrics">
              <div className="metric"><span>{t.mCoord}</span><b data-testid="m-coord">{def.coordination}</b></div>
              <div className="metric"><span>{t.mPacking}</span><b data-testid="m-packing">{packing.toFixed(4)}</b></div>
              <div className="metric"><span>({plane}) {t.mPlanar}</span>
                <b data-testid="m-planar">{section.density.toFixed(4)} <small>{t.perAng2}</small></b></div>
              <div className="metric"><span>({plane}) {t.mSection}</span>
                <b data-testid="m-section">{section.sectionIds.length}</b></div>
            </div>
          </div>
        </section>
      </main>

      <footer>
        <span>{t.footL}</span><span>{t.footR}</span>
      </footer>
    </div>
  );
}
