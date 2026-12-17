import { useEffect, useRef, useState } from 'react'

const unsure = 'I’m not sure'
const days = ['0 days', '1–2 days', '3–4 days', '5–7 days', unsure] as const
const activityImpact = ['Not at all', 'A little', 'Quite a bit', 'I avoided this activity because of dizziness', unsure] as const

const catalogues = [
  {
    letter: 'A', title: 'Your symptoms',
    questions: [
      { id: 'a1', prompt: 'On how many of the past 7 days did you feel dizzy?', detail: 'Count each day once, even if you felt dizzy more than once that day.', options: days, term: 'dizziness', definition: 'Here, dizziness can mean feeling lightheaded, unsteady, or like you or the room are moving. Include brief episodes, too.' },
      { id: 'a2', prompt: 'On how many of the past 7 days did it feel like the room was spinning around you?', detail: 'Count a day even if the spinning lasted only a few seconds.', options: days, term: 'spinning', definition: 'Spinning means feeling as though you or your surroundings are turning even though there may be no actual movement.' },
      { id: 'a3', prompt: 'When you had a dizzy spell, how long did it usually last from start to finish?', detail: 'Choose the answer that best describes a typical episode.', options: ['I had no dizzy spells', 'Less than a minute', '1 to 10 minutes', 'More than 10 minutes', unsure], term: 'a dizzy spell', definition: 'A dizzy spell is one period of dizziness, from when it starts to when you feel back to normal.' },
      { id: 'a4', prompt: 'On how many of the past 7 days did you feel unsteady while standing?', detail: 'Include times you felt unsteady even if you didn’t lose your balance.', options: days, term: 'unsteadiness', definition: 'Unsteadiness is the feeling that you might lose your balance, even if you do not fall.' },
    ],
  },
  {
    letter: 'B', title: 'Your daily activities',
    questions: [
      { id: 'b1', prompt: 'Over the past 7 days, how much did dizziness affect your ability to walk outside?', detail: 'Think about short walks as well as longer trips.', options: activityImpact, term: 'dizziness', definition: 'Here, dizziness can mean feeling lightheaded, unsteady, or like you or the room are moving. Include brief episodes, too.' },
      { id: 'b2', prompt: 'Over the past 7 days, how much did dizziness affect your ability to go up or down stairs?', detail: 'Include short flights of stairs, such as steps at an entrance.', options: activityImpact },
      { id: 'b3', prompt: 'How much did dizziness affect your ability to carry out your usual daily tasks?', detail: 'Consider activities like cooking, shopping, or working.', options: activityImpact },
      { id: 'b4', prompt: 'Over the past 7 days, how confident did you feel moving around on your own?', detail: 'Think about moving around both at home and away from home.', options: ['Not confident', 'A little confident', 'Mostly confident', 'Very confident', unsure], term: 'moving around on your own', definition: 'Think about moving without help from another person, using any mobility aid you normally use.' },
    ],
  },
] as const

type Question = (typeof catalogues)[number]['questions'][number]
const followUp = {
  id: 'a1-follow-up',
  parent: 'a1',
  trigger: days[3],
  prompt: 'What were you usually doing when the dizziness started?',
  options: ['Standing up or changing position', 'Walking or moving around', 'Sitting or lying still', 'It varied', unsure],
} as const
type AnswerId = Question['id'] | typeof followUp.id
type AnswerMap = Partial<Record<AnswerId, string>>
type Screen = 'question' | 'transition' | 'review' | 'complete'
type IconName = 'single' | 'group' | 'left' | 'right' | 'help' | 'chevron' | 'close' | 'reset' | 'edit'

function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  const paths: Record<IconName, React.ReactNode> = {
    single: <><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6m-6 4h6"/></>,
    group: <><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M5 12h14M9 7.5h6m-6 9h6"/></>,
    left: <path d="m11 6-6 6 6 6m-6-6h14"/>,
    right: <path d="m13 6 6 6-6 6m6-6H5"/>,
    help: <><circle cx="12" cy="12" r="9"/><path d="M9.3 9a2.8 2.8 0 0 1 5.4 1c0 1.7-2.7 2.1-2.7 3.4m0 3.1h.01"/></>,
    chevron: <path d="m6 9 6 6 6-6"/>,
    close: <path d="m6 6 12 12M6 18 18 6"/>,
    reset: <path d="M4 11a8 8 0 1 1 1.5 6M4 5v6h6"/>,
    edit: <path d="m14 6 4 4M5 19l4-.8L20 7l-4-4L5 14z"/>,
  }
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">{paths[name]}</svg>
}

const focus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink'
const primary = `inline-flex min-h-12 items-center justify-center gap-2 rounded-md border border-transparent bg-clinical px-[18px] text-base font-semibold text-white hover:border-ink ${focus}`
const secondary = `inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-2 text-base font-semibold text-muted-ink hover:bg-field ${focus}`

function hasFollowUp(id: Question['id'], answers: AnswerMap, enabled: boolean) {
  return enabled && id === followUp.parent && answers[id] === followUp.trigger
}

function Progress({ stage, answers, followUpEnabled }: { stage: number; answers: AnswerMap; followUpEnabled: boolean }) {
  const isComplete = (id: Question['id']) => answers[id] !== undefined &&
    (!hasFollowUp(id, answers, followUpEnabled) || answers[followUp.id] !== undefined)
  return <div className="border-b border-line bg-header px-5 py-3.5 sm:px-6">
    <p className="mb-1.5 text-sm font-medium text-muted-ink">{stage >= 0 ? `Step ${stage + 1} of ${catalogues.length}` : 'Questionnaire progress'}</p>
    <div className="grid grid-cols-2 gap-4">
      {catalogues.map((cat, i) => {
        const done = cat.questions.filter(q => isComplete(q.id)).length
        const current = stage === i
        return <div key={cat.letter} aria-current={current ? 'step' : undefined} className="min-w-0 py-1">
          <div className="flex items-center justify-between gap-x-1 gap-y-1.5 flex-wrap">
            <span className={`text-sm ${current ? 'font-bold text-ink' : 'font-medium text-muted-ink'}`}>Catalogue {cat.letter}</span>
            <span className="text-sm font-medium tabular-nums text-muted-ink">{done}/{cat.questions.length}</span>
          </div>
          <div role="progressbar" aria-label={`Catalogue ${cat.letter} answers`} aria-valuenow={done} aria-valuemax={cat.questions.length} className="mt-1.5 flex gap-1">
            {cat.questions.map(q => <span key={q.id} className={`h-[3px] flex-1 ${isComplete(q.id) ? 'bg-muted-ink' : 'bg-line'}`}/>)}
          </div>
        </div>
      })}
    </div>
  </div>
}

function AnswerOptions({ id, options, answer, invalid, onAnswer, className = '' }: {
  id: AnswerId; options: readonly string[]; answer?: string; invalid: boolean;
  onAnswer: (value: string) => void; className?: string;
}) {
  return <fieldset aria-labelledby={`${id}-title`} aria-describedby={invalid ? `${id}-error` : undefined} className={`min-w-0 ${className}`}>
    {invalid && <p id={`${id}-error`} role="alert" className="mb-2 rounded-md border border-control bg-field px-3 py-2 text-base font-semibold text-ink">Choose an answer to continue.</p>}
    <div className="grid gap-2">
      {options.map(option => <label key={option} className={`relative flex min-h-12 cursor-pointer items-center rounded-[4px] border px-3.5 py-2.5 text-base leading-6 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink motion-safe:transition-colors motion-safe:duration-250 motion-safe:ease-gentle ${answer === option ? 'border-clinical bg-clinical font-bold text-white' : 'border-control bg-panel font-medium text-ink hover:border-ink hover:bg-field'}`}>
        <input type="radio" name={id} value={option} checked={answer === option} onChange={() => onAnswer(option)} className="sr-only"/>
        {option}
      </label>)}
    </div>
  </fieldset>
}

function QuestionCard({ question, number, total, answer, invalid, onAnswer, onHelp, children }: {
  question: Question; number: number; total: number; answer?: string; invalid: boolean;
  onAnswer: (value: string) => void; onHelp: () => void; children?: React.ReactNode;
}) {
  return <section aria-labelledby={`${question.id}-title`} className="not-first:mt-4 not-first:border-t not-first:border-line not-first:pt-4">
    <p className="text-sm font-medium tabular-nums text-muted-ink">Question {number} of {total}</p>
    <h2 id={`${question.id}-title`} className="mt-2 font-display text-[clamp(1.6rem,5vw,1.875rem)] leading-[1.14] font-extrabold tracking-[-0.045em] text-ink">{question.prompt}</h2>
    <p className="mt-2 text-base leading-6 text-muted-ink">{question.detail}</p>
    {'term' in question && <button type="button" onClick={onHelp} className={`inline-flex min-h-11 items-center gap-2 rounded-md text-left text-base font-medium text-ink underline decoration-control underline-offset-4 hover:decoration-ink ${focus}`}><Icon name="help" size={17}/> What {question.term === 'dizziness' || question.term === 'a dizzy spell' ? 'counts as' : 'is meant by'} {question.term}?</button>}
    <AnswerOptions id={question.id} options={question.options} answer={answer} invalid={invalid} onAnswer={onAnswer} className={'term' in question ? '' : 'mt-2.5'}/>
    {children}
  </section>
}

export default function App() {
  const [darkMode, setDarkMode] = useState(false)
  const [density, setDensity] = useState(1)
  const [followUpEnabled, setFollowUpEnabled] = useState(true)
  const [answers, setAnswers] = useState<AnswerMap>({})
  const [stage, setStage] = useState(0)
  const [position, setPosition] = useState(0)
  const [screen, setScreen] = useState<Screen>('question')
  const [reviewFrom, setReviewFrom] = useState<'transition' | 'complete'>('complete')
  const [editing, setEditing] = useState(false)
  const [editTarget, setEditTarget] = useState(0)
  const [draft, setDraft] = useState<AnswerMap>({})
  const [invalid, setInvalid] = useState(false)
  const [help, setHelp] = useState<Question | null>(null)
  const frame = useRef<HTMLElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const moved = useRef(false)
  const catalogue = catalogues[stage]
  const visible = catalogue.questions.slice(position, position + density)
  const currentAnswers = editing ? { ...answers, ...draft } : answers
  const showFollowUp = screen === 'question' && visible.some(q => hasFollowUp(q.id, currentAnswers, followUpEnabled))

  useEffect(() => {
    if (help && !dialog.current?.open) dialog.current?.showModal()
  }, [help])

  useEffect(() => {
    if (moved.current) {
      frame.current?.focus({ preventScroll: true })
      if (window.matchMedia('(width < 40rem)').matches) window.scrollTo({ top: 0 })
      else frame.current?.scrollIntoView({ block: 'nearest' })
      moved.current = false
    }
  }, [stage, position, density, screen])

  function go(next: Screen, nextStage = stage, nextPosition = position) {
    moved.current = true
    setInvalid(false)
    setStage(nextStage)
    setPosition(nextPosition)
    setScreen(next)
  }

  function reset() {
    setAnswers({})
    setDraft({})
    setEditing(false)
    if (screen === 'question' && stage === 0 && position === 0) {
      setInvalid(false)
      frame.current?.focus({ preventScroll: true })
      if (window.matchMedia('(width < 40rem)').matches) window.scrollTo({ top: 0 })
    } else go('question', 0, 0)
  }

  function changeDensity(value: number) {
    if (value === density) return
    setDensity(value)
    if (screen === 'question') go('question', stage, Math.floor((editing ? editTarget : position) / value) * value)
  }

  function answerQuestion(id: AnswerId, value: string) {
    const update = editing ? setDraft : setAnswers
    update(previous => {
      const nextAnswers = { ...previous, [id]: value }
      if (id === followUp.parent && value !== followUp.trigger) nextAnswers[followUp.id] = undefined
      return nextAnswers
    })
  }

  function validate(questions: readonly Question[]) {
    const requiredIds = questions.flatMap<AnswerId>(q =>
      hasFollowUp(q.id, currentAnswers, followUpEnabled) ? [q.id, followUp.id] : [q.id])
    const missing = requiredIds.find(id => currentAnswers[id] === undefined)
    if (missing) {
      setInvalid(true)
      frame.current?.querySelector<HTMLInputElement>(`input[name="${missing}"]`)?.focus()
      return false
    }
    setInvalid(false)
    return true
  }

  function next() {
    if (!validate(visible)) return
    if (editing) {
      setAnswers(currentAnswers)
      setDraft({})
      setEditing(false)
      go('review')
    } else if (position + density < catalogue.questions.length) go('question', stage, position + density)
    else if (stage === 0) go('transition')
    else {
      setReviewFrom('complete')
      go('review')
    }
  }

  function back() {
    if (editing) {
      setDraft({})
      setEditing(false)
      go('review')
    } else if (position > 0) go('question', stage, position - density)
    else if (stage === 1) go('transition', 0, catalogues[0].questions.length - density)
  }

  function renderQuestion(q: Question, number: number, total: number) {
    return <QuestionCard key={q.id} question={q} number={number} total={total} answer={currentAnswers[q.id]} invalid={invalid && currentAnswers[q.id] === undefined}
      onAnswer={value => answerQuestion(q.id, value)} onHelp={() => setHelp(q)}>
      {q.id === followUp.parent && <div inert={!showFollowUp} aria-hidden={!showFollowUp} className={`grid motion-safe:transition-[grid-template-rows,opacity] motion-safe:duration-400 motion-safe:ease-gentle ${showFollowUp ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}>
        <div className="min-h-0 overflow-hidden">
          <section aria-labelledby={`${followUp.id}-title`} className="mt-3 rounded-lg border border-line bg-header p-3">
            <p className="text-base font-semibold text-muted-ink">Follow-up question</p>
            <h3 id={`${followUp.id}-title`} className="mt-1 font-display text-xl leading-tight font-extrabold">{followUp.prompt}</h3>
            <AnswerOptions id={followUp.id} options={followUp.options} answer={currentAnswers[followUp.id]} invalid={showFollowUp && invalid && currentAnswers[followUp.id] === undefined} onAnswer={value => answerQuestion(followUp.id, value)} className="mt-3"/>
          </section>
        </div>
      </div>}
    </QuestionCard>
  }

  const progressStage = screen === 'complete' || screen === 'review' ? -1 : stage
  const partialReview = reviewFrom === 'transition'
  const progress = <Progress stage={progressStage} answers={answers} followUpEnabled={followUpEnabled}/>

  return <div data-theme={darkMode ? 'dark' : 'light'} className="relative isolate min-h-dvh bg-night pb-[env(safe-area-inset-bottom,0px)] pl-[env(safe-area-inset-left,0px)] pr-[env(safe-area-inset-right,0px)] text-ink">
    <div className="sticky top-0 z-20 bg-night pt-[calc(env(safe-area-inset-top,0px)_+_0.5rem)] sm:static sm:pt-[env(safe-area-inset-top,0px)]">
      <header className="relative border-b border-line bg-header">
        <div className="mx-auto flex min-h-[68px] max-w-[1216px] items-center gap-4 px-4 py-2 sm:px-8">
          <span className="font-display text-2xl font-bold">VertiGO</span>
          <span className="hidden text-base text-muted-ink sm:block">Symptom intake</span>
          <button type="button" role="switch" aria-checked={darkMode} onClick={() => setDarkMode(value => !value)} className={`ml-auto inline-flex min-h-11 items-center gap-2 rounded-md px-1 text-base font-medium hover:text-muted-ink ${focus}`}>
            Dark mode
            <span aria-hidden="true" className={`flex h-5 w-9 items-center rounded-full border p-[2px] ${darkMode ? 'justify-end border-muted-ink bg-muted-ink' : 'border-control bg-field'}`}>
              <span className={`size-3 rounded-full ${darkMode ? 'bg-panel' : 'bg-muted-ink'}`}/>
            </span>
          </button>
        </div>
      </header>
      <div className="mx-auto max-w-[472px] px-4 pt-3 sm:hidden">
        <div className="overflow-hidden rounded-t-lg border-x border-t border-line">{progress}</div>
      </div>
    </div>

    <main className="relative mx-auto w-full max-w-[472px] px-4 pb-5 sm:py-7">
      <article ref={frame} tabIndex={-1} aria-label="VertiGO questionnaire" className="overflow-hidden rounded-b-lg border-x border-b border-line bg-panel focus:outline-none sm:rounded-lg sm:border-t">
        <div className="hidden sm:block">{progress}</div>
        <div className="px-5 py-4 sm:px-6">
          {screen === 'question' && <>
            <p className="mb-1 text-base font-semibold text-ink">{catalogue.title}</p>
            <p role="status" className="sr-only">{showFollowUp ? 'Follow-up question available below question 1.' : ''}</p>
            {visible.map((q, i) => renderQuestion(q, position + i + 1, catalogue.questions.length))}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
              <button type="button" onClick={back} disabled={!editing && stage === 0 && position === 0} className={`${secondary} disabled:cursor-not-allowed disabled:hover:bg-transparent`}>
                <Icon name="left" size={17}/>{editing ? 'Cancel edit' : 'Back'}
              </button>
              <button type="button" className={primary} onClick={next}>{editing ? 'Save correction' : 'Next'}<Icon name="right" size={17}/></button>
            </div>
          </>}

          {screen === 'transition' && <>
            <p className="text-base font-semibold text-muted-ink">Catalogue A complete</p>
            <h1 className="mt-2 font-display text-[28px] leading-tight font-extrabold tracking-[-0.04em]">Next: Catalogue B</h1>
            <p className="mt-2 text-base leading-6 text-muted-ink">You’ve answered all four questions about your symptoms. The next four are about how dizziness affects your daily activities.</p>
            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
              <button className={secondary} onClick={() => { setReviewFrom('transition'); go('review') }}>Review A</button>
              <button className={primary} onClick={() => go('question', 1, 0)}>Start Catalogue B<Icon name="right" size={17}/></button>
            </div>
          </>}

          {screen === 'review' && <section aria-labelledby="review-title">
            <p className="text-base font-semibold text-muted-ink">Check your responses</p>
            <h1 id="review-title" className="mt-2 font-display text-[28px] leading-tight font-extrabold tracking-[-0.04em]">Review your answers</h1>
            <p className="mt-2 text-base leading-6 text-muted-ink">Select Edit to correct an answer, then return here to continue.</p>
            {catalogues.slice(0, partialReview ? 1 : 2).map((cat, i) => <section key={cat.letter} className="mt-5">
              <h2 className="mb-2 text-base font-bold">Catalogue {cat.letter} · {cat.title}</h2>
              <ul className="divide-y divide-line rounded-xl border border-line">
                {cat.questions.map((q, j) => <li key={q.id} className="flex items-center justify-between gap-2 px-3 py-2 text-base">
                  <div>
                    <p className="font-semibold">{q.prompt}</p><p className="mt-0.5 text-muted-ink">{answers[q.id] ?? 'Unanswered'}</p>
                    {hasFollowUp(q.id, answers, followUpEnabled) && <div className="mt-2 border-t border-line pt-2">
                      <p className="font-semibold">{followUp.prompt}</p>
                      <p className="mt-0.5 text-muted-ink">{answers[followUp.id] ?? 'Unanswered'}</p>
                    </div>}
                  </div>
                  <button aria-label={`Edit Catalogue ${cat.letter} question ${j + 1}: ${q.prompt}`} className={secondary} onClick={() => {
                    setEditTarget(j)
                    setEditing(true)
                    go('question', i, Math.floor(j / density) * density)
                  }}><Icon name="edit" size={15}/>Edit</button>
                </li>)}
              </ul>
            </section>)}
            <div className="mt-5 flex justify-end">
              <button className={partialReview ? secondary : primary} onClick={() => {
                if (partialReview) go('transition', 0)
                else go('complete')
              }}>{partialReview ? 'Back to transition' : 'Finish questionnaire'}<Icon name="right" size={17}/></button>
            </div>
          </section>}

          {screen === 'complete' && <>
            <h1 className="font-display text-[28px] leading-tight font-extrabold tracking-[-0.04em]">Questionnaire complete</h1>
            <p className="mt-2 text-base leading-6 text-muted-ink">You’ve finished both catalogues. Your practice answers were not submitted and will clear when you reload.</p>
            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
              <button className={secondary} onClick={() => go('review')}>Review answers</button>
              <button className={secondary} onClick={reset}>Start again<Icon name="reset" size={17}/></button>
            </div>
          </>}
        </div>
      </article>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-2 px-0.5">
        <p className="text-base leading-6 text-muted-ink">Practice only · Answers aren’t submitted</p>
        <button onClick={reset} className={`inline-flex min-h-11 items-center gap-1.5 rounded-md px-1 text-base font-semibold text-ink hover:underline ${focus}`}><Icon name="reset" size={15}/> Restart</button>
      </div>
      <details className="group border-t border-line">
        <summary className={`flex min-h-11 list-none items-center justify-between rounded-sm text-base font-semibold text-muted-ink cursor-pointer ${focus}`}>Study settings <span className="group-open:rotate-180"><Icon name="chevron" size={16}/></span></summary>
        <p id="versions-label" className="mb-2 text-base text-muted-ink">Question layout</p>
        <div role="group" aria-labelledby="versions-label" className="inline-grid w-full max-w-[380px] grid-cols-2 rounded-md border border-line bg-header p-1">
          {[1, 2].map(value => <button key={value} aria-pressed={density === value} onClick={() => changeDensity(value)} className={`flex min-h-11 items-center justify-center gap-1.5 rounded-md border px-1.5 text-base font-semibold ${focus} ${density === value ? 'border-clinical bg-clinical text-white' : 'border-transparent text-muted-ink hover:bg-field'}`}>
            <Icon name={value === 1 ? 'single' : 'group'} size={16}/><span>{value} {value === 1 ? 'question' : 'questions'} / screen</span>
          </button>)}
        </div>
        {screen === 'question' && stage === 0 && position === 0 && !editing && <div>
          <button type="button" role="switch" aria-checked={followUpEnabled} onClick={() => { setFollowUpEnabled(value => !value); setInvalid(false) }} className={`${secondary} mt-1`}>
            Follow-up version
            <span aria-hidden="true" className={`flex h-5 w-9 items-center rounded-full border p-[2px] ${followUpEnabled ? 'justify-end border-clinical bg-clinical' : 'border-control bg-field'}`}>
              <span className={`size-3 rounded-full ${followUpEnabled ? 'bg-white' : 'bg-muted-ink'}`}/>
            </span>
          </button>
        </div>}
      </details>
    </main>

    <dialog ref={dialog} onClose={() => setHelp(null)} aria-labelledby="help-title" className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-[392px] overflow-auto rounded-xl border border-control bg-panel p-5 text-ink backdrop:bg-black/65">
      {help && 'term' in help && <>
        <div className="flex items-center justify-between">
          <p className="inline-flex items-center gap-2 text-base font-semibold text-muted-ink"><Icon name="help" size={18}/> Term help</p>
          <button aria-label="Close term help" className={secondary} onClick={() => dialog.current?.close()}><Icon name="close" size={20}/></button>
        </div>
        <h2 id="help-title" className="mt-1 font-display text-2xl font-extrabold first-letter:uppercase">{help.term}</h2>
        <p className="mt-2 text-base leading-6 text-muted-ink">{help.definition}</p>
        <button className={`${secondary} mt-5 w-full border border-control`} onClick={() => dialog.current?.close()}>Back to question</button>
      </>}
    </dialog>
  </div>
}
