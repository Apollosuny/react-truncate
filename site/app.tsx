import { useState } from 'react'
import { Truncate } from '../src'
import { CodeBlock } from './code-block'
import { Playground } from './playground'
import { POST } from './samples'

const GITHUB = 'https://github.com/Apollosuny/react-truncate'
const NPM = 'https://www.npmjs.com/package/@apollosuny/react-truncate'
const STORYBOOK = '/storybook/'

function CssClamp() {
  const [expanded, setExpanded] = useState(false)
  return (
    <>
      <p className={expanded ? undefined : 'css-clamp'}>{POST}</p>
      <button type="button" className="css-toggle" onClick={() => setExpanded(!expanded)}>
        {expanded ? 'See less' : 'See more'}
      </button>
    </>
  )
}

export function App() {
  return (
    <>
      <header>
        <span className="name">react-truncate</span>
        <nav aria-label="Project">
          <a href={STORYBOOK}>Storybook</a>
          <a href={NPM}>npm</a>
          <a href={GITHUB}>GitHub</a>
        </nav>
      </header>

      <main>
        <div className="intro">
          <h1>Multi-line truncation for React, with “See&nbsp;more” on the last line</h1>
          <div>
            <p>
              Cuts text at the last character that fits, leaves room for the toggle, and does it
              again when the width changes.
            </p>
            <CodeBlock code="npm i @apollosuny/react-truncate" label="Copy install command" />
          </div>
        </div>

        <Playground />

        <section id="compare" aria-labelledby="compare-title">
          <h2 id="compare-title">When CSS line-clamp is enough</h2>
          <p className="lead">
            If you only need a trailing “…”, use <code>line-clamp</code>. It costs no JavaScript.
            Use this library when the toggle belongs on the same line as the text, or when you need
            to know whether the text was cut.
          </p>
          <div className="compare">
            <div>
              <h3>CSS line-clamp</h3>
              <CssClamp />
            </div>
            <div>
              <h3>react-truncate</h3>
              <Truncate lines={3} moreLabel="See more" lessLabel="See less">
                {POST}
              </Truncate>
            </div>
          </div>
        </section>

        <section aria-labelledby="ssr-title">
          <h2 id="ssr-title">The page doesn’t jump after hydration</h2>
          <p className="lead">
            Server HTML is already clamped to the right number of lines, so the text below stays
            where it is when React takes over. This page is server-rendered with it.
          </p>
          <table>
            <caption>
              Cumulative Layout Shift for five truncated posts, measured in headless Chrome
            </caption>
            <thead>
              <tr>
                <th scope="col">Version</th>
                <th scope="col">Layout shift</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">0.4.0</th>
                <td>0.548</td>
              </tr>
              <tr>
                <th scope="row">0.5.0</th>
                <td>0</td>
              </tr>
            </tbody>
          </table>
        </section>

        <section aria-labelledby="details-title">
          <h2 id="details-title">What you get</h2>
          <dl>
            <div>
              <dt>About 5 KB gzipped</dt>
              <dd>No runtime dependencies. React 18 or 19 is the only peer.</dd>
            </div>
            <div>
              <dt>Readable by screen readers</dt>
              <dd>
                Plain text is exposed in full while it is cut on screen. The built-in toggle sets
                its own ARIA attributes.
              </dd>
            </div>
            <div>
              <dt>Links and components stay intact</dt>
              <dd>Inline JSX is cut without breaking the elements around it.</dd>
            </div>
            <div>
              <dt>Your own toggle</dt>
              <dd>
                Pass a label for a plain button, or render your own element. No stylesheet to import.
              </dd>
            </div>
          </dl>
        </section>
      </main>

      <footer>
        <a href={`${GITHUB}#api`}>API reference</a>
        <a href={STORYBOOK}>More examples in Storybook</a>
        <a href={`${GITHUB}/issues`}>Report an issue</a>
        <span>MIT license</span>
      </footer>
    </>
  )
}
