import { Link } from 'react-router-dom'
import Logo from '../components/Logo'
import { NavMenu } from '../components/SiteNav'
import { NAV_GROUPS } from '../lib/nav'

const REPO = 'https://github.com/Dhruvanshi29/code-reviewer'

/** The editor opens with this same kind of code, so the example is what people get. */
const SAMPLE: Array<{ code: string; note?: { severity: 'High' | 'Medium'; title: string; fix: string } }> = [
  { code: 'def get_user(user_id):' },
  { code: '    conn = sqlite3.connect("users.db")' },
  {
    code: '    query = "SELECT * FROM users WHERE id = " + user_id',
    note: { severity: 'High', title: 'Anyone can rewrite this query', fix: 'user_id is joined into the SQL text. Pass it as a parameter instead.' },
  },
  { code: '    return conn.execute(query).fetchone()' },
  { code: '' },
  { code: 'def calculate_average(numbers):' },
  {
    code: '    return sum(numbers) / len(numbers)',
    note: { severity: 'Medium', title: 'An empty list crashes this', fix: 'len(numbers) is 0, so the division fails. Return 0 or None first.' },
  },
]

const CHECKS = [
  ['Bugs', 'Crashes, wrong results and cases the code forgets, such as an empty list.'],
  ['Security', 'Injection, leaked secrets, weak checks on who can do what.'],
  ['Performance', 'Repeated work, slow loops, queries inside queries.'],
  ['Style', 'Confusing names and structure that make the next change harder.'],
  ['Best practices', 'Missing error handling, missing tests, outdated patterns.'],
]

function AnnotatedCode() {
  return (
    <figure className="panel overflow-hidden">
      <figcaption className="flex items-center justify-between border-b border-neutral-800 px-4 py-2.5 text-sm text-neutral-300">
        <span className="font-mono">users.py</span>
        <span>Example review</span>
      </figcaption>
      <ol className="py-3 font-mono text-sm leading-7">
        {SAMPLE.map(({ code, note }, i) => (
          <li key={i}>
            <div className={`flex gap-4 px-4 ${note ? 'bg-primary-950' : ''}`}>
              <span className="w-4 flex-shrink-0 select-none text-right text-neutral-500" aria-hidden="true">{i + 1}</span>
              <code className="min-w-0 whitespace-pre-wrap break-words text-neutral-100">{code || ' '}</code>
            </div>
            {note && (
              <div className="my-2 ml-6 mr-4 rounded-lg bg-neutral-800 px-3.5 py-3 font-sans leading-normal sm:ml-12">
                <p className="flex flex-wrap items-center gap-2 font-semibold text-white">
                  <span className={note.severity === 'High' ? 'badge-high' : 'badge-medium'}>{note.severity}</span> {note.title}
                </p>
                <p className="mt-1 text-neutral-300">{note.fix}</p>
              </div>
            )}
          </li>
        ))}
      </ol>
    </figure>
  )
}

export default function LandingPage() {
  const textLink = 'font-medium text-primary-300 underline decoration-primary-700 underline-offset-4 hover:decoration-primary-300'
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-40 border-b border-neutral-800 bg-neutral-950">
        <div className="mx-auto flex max-w-6xl items-center gap-1 px-3 py-2 md:gap-4 md:px-6">
          <NavMenu className="md:hidden" />
          <Logo />
          <nav aria-label="Sections" className="ml-auto hidden items-center gap-1 md:flex">
            <a href="#checks" className="btn-tool">What it checks</a>
            <a href="#projects" className="btn-tool">Whole projects</a>
            <a href="#your-code" className="btn-tool">Your code</a>
          </nav>
          <Link to="/app" className="btn-primary tap ml-auto px-4 py-2 md:ml-2">Review my code</Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 md:px-6">
        <section className="grid items-center gap-10 py-12 md:py-20 lg:grid-cols-[5fr_6fr] lg:gap-14">
          <div>
            <h1 className="text-4xl font-bold leading-[1.1] text-white md:text-5xl">Notes on your code, line by line</h1>
            <p className="mt-5 max-w-prose text-lg leading-relaxed text-neutral-300">
              Paste a file or bring in a GitHub repository. CodeSpectra marks bugs, security holes and slow spots on the exact line, then writes a fix you can accept or discard.
            </p>
            <Link to="/app" className="btn-primary tap mt-8 w-full px-6 py-3 md:w-auto md:text-base">Review my code</Link>
            <p className="mt-3 text-sm text-neutral-400">Free, with no account. A review usually takes about 15 seconds.</p>
          </div>
          <AnnotatedCode />
        </section>

        <section id="checks" className="scroll-mt-20 border-t border-neutral-800 py-12 md:py-16">
          <h2 className="text-2xl font-bold text-white md:text-3xl">What it checks</h2>
          <p className="mt-3 max-w-prose text-neutral-300">Every review scores five areas out of 10 and lists each problem with its line, how serious it is and what to do about it.</p>
          <dl className="mt-8 max-w-4xl">
            {CHECKS.map(([name, detail]) => (
              <div key={name} className="grid gap-1 border-t border-neutral-800 py-4 first:border-t-0 sm:grid-cols-[12rem_1fr]">
                <dt className="font-semibold text-white">{name}</dt>
                <dd className="text-neutral-300">{detail}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section id="projects" className="scroll-mt-20 border-t border-neutral-800 py-12 md:py-16">
          <h2 className="text-2xl font-bold text-white md:text-3xl">Load a whole project and look around</h2>
          <p className="mt-3 max-w-prose text-neutral-300">Import a repository, folder or ZIP in the editor once. These pages then work from your files.</p>
          <div className="mt-8 grid gap-8 sm:grid-cols-3">
            {NAV_GROUPS.map((group) => (
              <div key={group.title}>
                <h3 className="font-semibold text-white">{group.title}</h3>
                <ul className="mt-2">
                  {group.items.map((item) => (
                    <li key={item.path}><Link to={item.path} className="tap inline-flex items-center py-1 text-primary-300 hover:text-primary-200 hover:underline">{item.label}</Link></li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <section id="your-code" className="scroll-mt-20 border-t border-neutral-800 py-12 md:py-16">
          <h2 className="text-2xl font-bold text-white md:text-3xl">What happens to your code</h2>
          <div className="mt-4 max-w-prose space-y-3 text-neutral-300">
            <p>To review it, your code goes to our server and on to an AI model hosted by NVIDIA. Our server keeps analysis results, the files you run a workflow on, and details of some requests that fail.</p>
            <p>Your draft, imported files and review history are saved in this browser. If you sign in, your review history is also saved to your account. The <Link to="/privacy" className={textLink}>privacy policy</Link> has the details.</p>
            <p>Leave out passwords and keys, and only send code you are allowed to share. AI notes can be wrong, so read each fix before you accept it.</p>
          </div>
        </section>
      </main>

      <footer className="border-t border-neutral-800">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-sm text-neutral-300 sm:flex-row sm:items-center sm:justify-between md:px-6">
          <p>CodeSpectra AI is free and has no paid plans.</p>
          <p className="flex flex-wrap gap-x-6">
            <Link to="/privacy" className={`tap inline-flex items-center ${textLink}`}>Privacy</Link>
            <Link to="/terms" className={`tap inline-flex items-center ${textLink}`}>Terms</Link>
            <a href={REPO} target="_blank" rel="noopener noreferrer" className={`tap inline-flex items-center ${textLink}`}>Source on GitHub</a>
            <a href={`${REPO}/issues`} target="_blank" rel="noopener noreferrer" className={`tap inline-flex items-center ${textLink}`}>Report a problem</a>
          </p>
        </div>
      </footer>
    </div>
  )
}
