import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'
import { Truncate } from '../src'
import { CodeBlock } from './code-block'
import { SAMPLES, type Sample } from './samples'

const MIN_WIDTH = 200
const INITIAL_WIDTH = 520
const MAX_LINES = 6
const KEY_STEP = 10

function snippet(sample: Sample, lines: number) {
  return `<Truncate lines={${lines}}>
  <Truncate.Content moreLabel="See more" lessLabel="See less">
    ${sample.code}
  </Truncate.Content>
</Truncate>`
}

export function Playground() {
  const [sampleId, setSampleId] = useState(SAMPLES[0].id)
  const [lines, setLines] = useState(3)
  const [width, setWidth] = useState(INITIAL_WIDTH)
  const [maxWidth, setMaxWidth] = useState(INITIAL_WIDTH)
  const stageRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<{ x: number; width: number } | null>(null)

  const sample = SAMPLES.find((s) => s.id === sampleId)!
  // `width` keeps the requested value, so the frame grows back after a resize.
  const shownWidth = Math.min(width, maxWidth)

  useEffect(() => {
    const stage = stageRef.current!
    const observer = new ResizeObserver(([entry]) => {
      setMaxWidth(Math.max(MIN_WIDTH, Math.floor(entry.contentRect.width)))
    })
    observer.observe(stage)
    return () => observer.disconnect()
  }, [])

  const resize = (next: number) =>
    setWidth(Math.round(Math.min(maxWidth, Math.max(MIN_WIDTH, next))))

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    dragRef.current = { x: e.clientX, width: shownWidth }
  }
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    if (drag) resize(drag.width + e.clientX - drag.x)
  }
  const endDrag = () => {
    dragRef.current = null
  }

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const next: Record<string, number> = {
      ArrowLeft: shownWidth - KEY_STEP,
      ArrowDown: shownWidth - KEY_STEP,
      ArrowRight: shownWidth + KEY_STEP,
      ArrowUp: shownWidth + KEY_STEP,
      Home: MIN_WIDTH,
      End: maxWidth,
    }
    if (!(e.key in next)) return
    e.preventDefault()
    resize(next[e.key])
  }

  return (
    <section className="playground" aria-label="Playground">
      <div className="controls">
        <fieldset className="samples">
          <legend>Text</legend>
          {SAMPLES.map((s) => (
            <label key={s.id}>
              <input
                type="radio"
                name="sample"
                value={s.id}
                checked={s.id === sampleId}
                onChange={() => setSampleId(s.id)}
              />
              <span>{s.label}</span>
            </label>
          ))}
        </fieldset>
        <label className="lines">
          <span>Lines</span>
          <input
            type="range"
            min={1}
            max={MAX_LINES}
            value={lines}
            onChange={(e) => setLines(Number(e.target.value))}
          />
          <output>{lines}</output>
        </label>
      </div>

      <div className="stage" ref={stageRef}>
        <div className="frame" style={{ width }}>
          <Truncate key={sampleId} lines={lines}>
            <Truncate.Content moreLabel="See more" lessLabel="See less">
              {sample.content}
            </Truncate.Content>
          </Truncate>
          <div
            className="handle"
            role="slider"
            tabIndex={0}
            aria-label="Text width"
            aria-orientation="horizontal"
            aria-valuemin={MIN_WIDTH}
            aria-valuemax={maxWidth}
            aria-valuenow={shownWidth}
            aria-valuetext={`${shownWidth} pixels`}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onKeyDown={onKeyDown}
          />
        </div>
        <p className="hint">
          Drag the right edge to change the width. <span className="width">{shownWidth}px</span>
        </p>
      </div>

      <CodeBlock code={snippet(sample, lines)} label="Copy code" />
    </section>
  )
}
