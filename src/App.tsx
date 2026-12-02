import { useEffect, useRef, useState, type PointerEvent as RPE } from 'react'
import { Stage, type Finition } from './stage'
import { appliquerTheme } from './theme'
import { ANNONCES, PHOTOS, RELEVE } from './donnees'

const TEINTES = [
  { n: 'Rose', c: '#e39fbc' }, { n: 'Framboise', c: '#a8356e' }, { n: 'Mariner Blue', c: '#12346e' }, { n: 'Crystal White', c: '#f2f1ec' },
  { n: 'Brilliant Black', c: '#141416' }, { n: 'British Racing Green', c: '#0f3a2a' }, { n: 'Classic Red', c: '#b1121b' },
]
const JANTES = [{ n: 'Argent', c: '#c9c9cf' }, { n: 'Noir', c: '#1b1b1f' }, { n: 'Or', c: '#b8923c' }, { n: 'Rose', c: '#e39fbc' }]
const FINS: { id: Finition; n: string }[] = [{ id: 'brillant', n: 'Brillant' }, { id: 'satine', n: 'Satiné' }, { id: 'mat', n: 'Mat' }]
const PRESETS = [
  { id: 'rose', n: 'Pink edition', paint: '#e39fbc', rim: '#b8923c', fin: 'satine' as Finition },
  { id: 'red', n: 'Classic Red', paint: '#b1121b', rim: '#c9c9cf', fin: 'brillant' as Finition },
  { id: 'blue', n: 'Mariner Blue', paint: '#12346e', rim: '#c9c9cf', fin: 'brillant' as Finition },
]
const CHIFFRES = [{ v: '115 ch', l: 'Puissance' }, { v: '955 kg', l: 'Poids' }, { v: '185 km/h', l: 'Vitesse max.' }]

const Chiffres = () => <ul className="stats">{CHIFFRES.map((s) => <li key={s.l}><b>{s.v}</b><span>{s.l}</span></li>)}</ul>
const TEMPS = [
  { n: 'Admission', t: 'Le piston descend, la soupape s’ouvre : l’air et l’essence entrent.' },
  { n: 'Compression', t: 'Tout se ferme, le piston remonte et serre le mélange.' },
  { n: 'Combustion', t: 'La bougie enflamme le mélange, le piston est repoussé. Seul temps qui produit de la force.' },
  { n: 'Échappement', t: 'La soupape d’échappement s’ouvre, le piston chasse les gaz brûlés.' },
]
const FICHE = [['Cylindrée', '1 597 cm³'], ['Alésage × course', '78 × 83,6 mm'], ['Puissance', '115 ch à 6 500 tr/min'], ['Couple', '136 Nm à 5 500 tr/min'], ['Distribution', '2 arbres, 16 soupapes, courroie'], ['Matières', 'Bloc fonte, culasse alliage']]
const aller = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: id === 'details' || id === 'config' ? 'center' : 'start' })

export default function App() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const stage = useRef<Stage | null>(null)
  const [pct, setPct] = useState(0)
  const [pret, setPret] = useState(false)
  const [erreur, setErreur] = useState(false)
  const [paint, setPaint] = useState(PRESETS[0].paint)
  const [rim, setRim] = useState(PRESETS[0].rim)
  const [fin, setFin] = useState<Finition>(PRESETS[0].fin)
  const [phares, setPhares] = useState(true)
  const glisse = useRef<number | null>(null)
  const [temps, setTemps] = useState(0)
  const [rapide, setRapide] = useState(false)
  const [ouvert, setOuvert] = useState(true)

  useEffect(() => {
    let vivant = true
    let s: Stage
    try { s = new Stage(canvas.current!, ['hero', 'details', 'config', 'fin', 'moteur', 'photos'].map((id) => document.getElementById(id)!)) }
    catch { setErreur(true); setPret(true); return }
    stage.current = s
    s.onStroke = setTemps
    s.load((p) => vivant && setPct(p)).then(() => { if (!vivant) return; setPret(true) }).catch(() => { if (vivant) { setErreur(true); setPret(true) } })
    document.fonts?.ready.then(() => s.measure())
    return () => { vivant = false; stage.current = null; s.dispose() }
  }, [])
  useEffect(() => { stage.current?.setPaint(paint); stage.current?.setGlow(appliquerTheme(paint)) }, [paint, pret])
  useEffect(() => { stage.current?.setRim(rim) }, [rim, pret])
  useEffect(() => { stage.current?.setEngineFast(rapide) }, [rapide, pret])
  useEffect(() => { stage.current?.setEngineOpen(ouvert) }, [ouvert, pret])
  useEffect(() => { stage.current?.setFinition(fin) }, [fin, pret])
  useEffect(() => { stage.current?.setLights(phares) }, [phares, pret])

  const drag = {
    onPointerDown: (e: RPE) => { glisse.current = e.clientX; e.currentTarget.setPointerCapture(e.pointerId) },
    onPointerMove: (e: RPE) => { if (glisse.current === null) return; stage.current?.drag(e.clientX - glisse.current); glisse.current = e.clientX },
    onPointerUp: () => { glisse.current = null }, onPointerCancel: () => { glisse.current = null },
  }
  const preset = (p: (typeof PRESETS)[number]) => { setPaint(p.paint); setRim(p.rim); setFin(p.fin) }
  const libre = !TEINTES.some((t) => t.c === paint)

  return (
    <>
      <div className={`curtain ${pret ? 'off' : ''}`} role="status" aria-live="polite"><span className="mark">Miata</span><i style={{ transform: `scaleX(${pct})` }} /></div>
      <canvas ref={canvas} className="gl" aria-hidden />

      <header className="top">
        <a href="#hero" className="mark" onClick={(e) => { e.preventDefault(); scrollTo({ top: 0, behavior: 'smooth' }) }}>Miata</a>
        <nav aria-label="Sections">
          <button onClick={() => aller('details')}>Détails</button>
          <button onClick={() => aller('config')}>Configurateur</button>
          <button onClick={() => aller('moteur')}>Moteur</button>
          <button onClick={() => aller('photos')}>Photos</button>
          <button onClick={() => aller('annonces')}>À vendre</button>
        </nav>
      </header>

      <main>
        <section id="hero">
          <h1 className="giant" aria-label="Miata, Mazda MX-5 NA">Miata</h1>
          <div className="drag" {...drag} aria-hidden />
          <div className="heroUi">
            {erreur && <p className="err">La 3D n’a pas pu démarrer sur cet appareil.</p>}
            <Chiffres />
            <div className="pills">
              <button onClick={() => aller('details')}><em>›</em> Les détails</button>
              <button onClick={() => aller('config')}><em>›</em> Configurateur</button>
              <button onClick={() => setPhares((v) => !v)} aria-pressed={phares}><em>›</em> {phares ? 'Fermer les phares' : 'Lever les phares'}</button>
            </div>
          </div>
        </section>

        <section id="details">
          <div className="legend">
            <p><b>Vue arrière</b>Une ligne simple et basse, 3,97 m de long.</p>
            <p><b>Roadster</b>Deux places, moteur à l’avant, propulsion.</p>
          </div>
        </section>

        <section id="config">
          <div className="confLeft">
            <h2 className="giant small">MX-5</h2>
            <div className="drag" {...drag} aria-hidden />
            <Chiffres />
          </div>
          <aside className="panel" aria-label="Configurateur">
            <header><h3>Configurateur</h3><i /></header>
            <div className="panelCols">
              <div className="presets">
                {PRESETS.map((p) => (
                  <button key={p.id} onClick={() => preset(p)} className={paint === p.paint && rim === p.rim && fin === p.fin ? 'on' : ''}>
                    <img src={`/img/preset-${p.id}.webp`} alt="" /><span>{p.n}</span>
                  </button>
                ))}
              </div>
              <div className="opts">
                <fieldset><legend>Couleur de carrosserie</legend><div className="dots">
                  {TEINTES.map((t) => <button key={t.c} className={paint === t.c ? 'on' : ''} style={{ background: t.c }} onClick={() => setPaint(t.c)} aria-label={t.n} aria-pressed={paint === t.c} title={t.n} />)}
                  <label className={`plus ${libre ? 'on' : ''}`} title="Couleur libre" style={libre ? { background: paint } : undefined}><input type="color" value={paint} onChange={(e) => setPaint(e.target.value)} aria-label="Choisir une couleur libre" />{!libre && '+'}</label>
                </div></fieldset>
                <fieldset><legend>Couleur des jantes</legend><div className="dots">
                  {JANTES.map((t) => <button key={t.n} className={`rim ${rim === t.c ? 'on' : ''}`} style={{ background: `radial-gradient(circle,#0a090b 0 22%,${t.c} 23% 62%,#0a090b 63% 70%,${t.c} 71%)` }} onClick={() => setRim(t.c)} aria-label={`Jantes ${t.n}`} aria-pressed={rim === t.c} title={t.n} />)}
                </div></fieldset>
                <fieldset><legend>Finition</legend><div className="segs">
                  {FINS.map((f) => <button key={f.id} className={fin === f.id ? 'on' : ''} onClick={() => setFin(f.id)} aria-pressed={fin === f.id}>{f.n}</button>)}
                </div></fieldset>
                <fieldset><legend>Phares escamotables</legend><div className="segs">
                  <button className={phares ? 'on' : ''} onClick={() => setPhares(true)} aria-pressed={phares}>Levés</button>
                  <button className={!phares ? 'on' : ''} onClick={() => setPhares(false)} aria-pressed={!phares}>Fermés</button>
                </div></fieldset>
              </div>
            </div>
          </aside>
        </section>

        <section id="fin">
          <h2 className="giant wide">Roadster 89</h2>
        </section>

        <section id="moteur">
          <div className="motGauche">
            <h2 className="giant small">B6ZE</h2>
            <div className="drag" {...drag} aria-hidden />
            <div className="motCtl">
              <div className="segs"><button className={!rapide ? 'on' : ''} onClick={() => setRapide(false)} aria-pressed={!rapide}>Au ralenti</button><button className={rapide ? 'on' : ''} onClick={() => setRapide(true)} aria-pressed={rapide}>À fond</button></div>
              <div className="segs"><button className={ouvert ? 'on' : ''} onClick={() => setOuvert(true)} aria-pressed={ouvert}>Ouvert</button><button className={!ouvert ? 'on' : ''} onClick={() => setOuvert(false)} aria-pressed={!ouvert}>Fermé</button></div>
            </div>
          </div>
          <div className="motTexte">
            <p className="kick">Sous le capot</p>
            <h3>Petit, léger, et il adore prendre des tours</h3>
            <p className="lead">Un 4 cylindres en ligne de 1,6 litre placé à l’avant, dérivé de la Mazda 323. Pour la MX-5, il reçoit un vilebrequin et un volant moteur allégés. Chaque cylindre répète 4 temps :</p>
            <ol className="temps">
              {TEMPS.map((x, i) => <li key={x.n}><button className={temps === i ? 'on' : ''} onClick={() => stage.current?.seekStroke(i)} aria-current={temps === i}><i>{i + 1}</i><span><b>{x.n}</b><small>{x.t}</small></span></button></li>)}
            </ol>
            <p className="ordre">Le temps surligné est celui du cylindre 1, côté courroie. Ordre d’allumage 1-3-4-2 : un cylindre travaille à chaque demi-tour.</p>
            <dl className="fiche">{FICHE.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          </div>
        </section>

        <section id="photos">
          <div className="tete"><p className="kick">Notre sélection</p><h2 className="giant mid">En France</h2><p className="lead">Des MX-5 photographiées sur les routes, sur circuit et dans les salons français.</p></div>
          <div className="mosaique">
            {PHOTOS.map((p, i) => (
              <figure key={p.id} className={`ph${i}`}>
                <img src={`/img/photos/${p.id}.webp`} alt={`${p.titre}, ${p.lieu}`} loading="lazy" />
                <figcaption><b>{p.titre}</b><span>{p.lieu}</span><a href={p.source} target="_blank" rel="noreferrer">{p.auteur} · {p.licence}</a></figcaption>
              </figure>
            ))}
          </div>
        </section>

        <section id="annonces">
          <div className="tete"><p className="kick">Relevé le {RELEVE}</p><h2 className="giant mid">À vendre</h2><p className="lead">Six annonces en France trouvées sur LesAnciennes.com. Les prix sont ceux demandés par les vendeurs et peuvent avoir changé.</p></div>
          <ul className="ads">
            {ANNONCES.map((a) => (
              <li key={a.url}><a href={a.url} target="_blank" rel="noreferrer">
                <span className="adTop"><em>{a.annee}</em><i style={{ background: a.teinte }} title={a.couleur} /></span>
                <b>{a.prix}</b>
                <span className="adNom">{a.nom}</span>
                <span className="adInfo">{a.km} · {a.couleur}<br />{a.lieu}</span>
                <span className="adGo">Voir l’annonce ↗</span>
              </a></li>
            ))}
          </ul>
          <footer className="foot">
            <p className="signe">Conçu et développé par <a href="https://cv-emilie.netlify.app" target="_blank" rel="noreferrer">Emilie Rocherieux</a></p>
            <p>Concept personnel non officiel, sans lien avec Mazda. Chiffres de la version 1.6 de 1989. Moteur 3D créé pour ce site à partir de son architecture.</p>
            <p>Modèle 3D « <a href="https://sketchfab.com/3d-models/mazda-miata-mx-5-na-d51fcd44b74f4daf8012c41e0400c041" target="_blank" rel="noreferrer">Mazda Miata MX-5 NA</a> » par <a href="https://sketchfab.com/Lexyc16" target="_blank" rel="noreferrer">Lexyc16</a>, licence <a href="https://creativecommons.org/licenses/by/4.0/deed.fr" target="_blank" rel="noreferrer">CC BY 4.0</a>, couleurs et matières modifiées.</p>
          </footer>
        </section>
      </main>
    </>
  )
}
