import { useEffect, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import Logo from '../components/Logo'

// DRAFT for the owner's review. Every statement here describes what the code
// does today: change this page in the same commit as the code it describes.

const ISSUES = 'https://github.com/Dhruvanshi29/code-reviewer/issues'
const link = 'font-medium text-primary-300 underline underline-offset-4 hover:text-primary-200'

function Legal({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  // These are opened from page footers, which would leave the new page scrolled down.
  useEffect(() => { window.scrollTo(0, 0) }, [])
  return (
    <div className="mx-auto max-w-3xl px-4 py-6 md:px-6">
      <title>{`${title}: CodeSpectra AI`}</title>
      <header><Link to="/" aria-label="CodeSpectra AI home" className="tap inline-flex items-center"><Logo /></Link></header>
      <main className="py-8">
        <h1 className="text-3xl font-bold text-white">{title}</h1>
        <p className="mt-4 rounded-lg border border-amber-800 bg-amber-950 px-4 py-3 text-amber-200">
          Draft, 1 January 2027. The site owner has not approved this page yet.
        </p>
        <p className="mt-5 text-neutral-300">{intro}</p>
        <div className="mt-8 space-y-8">{children}</div>
      </main>
      <footer className="flex flex-wrap gap-x-6 border-t border-neutral-800 py-6 text-sm">
        <Link to="/privacy" className={`tap inline-flex items-center ${link}`}>Privacy policy</Link>
        <Link to="/terms" className={`tap inline-flex items-center ${link}`}>Terms</Link>
      </footer>
    </div>
  )
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-xl font-bold text-white">{title}</h2>
      <div className="mt-3 space-y-3 text-neutral-300 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5">{children}</div>
    </section>
  )
}

export function PrivacyPage() {
  return (
    <Legal title="Privacy policy" intro="What CodeSpectra AI collects, where it goes and how long it stays.">
      <Part title="What we collect">
        <ul>
          <li><strong className="text-white">Code you send.</strong> The code and files you submit, your instructions and your chat messages.</li>
          <li><strong className="text-white">Results.</strong> Reviews, scans and other answers made from your code.</li>
          <li><strong className="text-white">Account details, if you sign up.</strong> Your email address and password. Supabase handles sign-in and our server never receives your password.</li>
          <li><strong className="text-white">A random browser ID.</strong> It links your workflow runs and scans to your browser.</li>
          <li><strong className="text-white">A usage log.</strong> The action, time, outcome and AI usage of some requests, with your account ID if you are signed in.</li>
          <li><strong className="text-white">Your IP address.</strong> Our server uses it to limit how many requests one visitor can make. Our hosting companies also see it.</li>
        </ul>
      </Part>
      <Part title="Where it is kept">
        <ul>
          <li><strong className="text-white">In your browser.</strong> Your draft, imported files, review history and browser ID. Review history stays in the browser after you sign out.</li>
          <li><strong className="text-white">In our database.</strong> Workflow runs, including the full files you ran them on, scan results, the usage log, and details of some requests that failed.</li>
          <li><strong className="text-white">In Supabase, if you are signed in.</strong> Your review history, including the reviewed code.</li>
          <li><strong className="text-white">In server memory.</strong> Recent AI answers, for up to 7 days, so the same question is not paid for twice.</li>
        </ul>
      </Part>
      <Part title="Who receives it">
        <ul>
          <li><strong className="text-white">NVIDIA</strong> runs the AI models and receives the code and messages to be analysed. Groq may receive them instead when NVIDIA is not available.</li>
          <li><strong className="text-white">Supabase</strong> stores accounts and signed-in review history.</li>
          <li><strong className="text-white">Render and Vercel</strong> host the server and this website.</li>
          <li><strong className="text-white">Google</strong> serves our fonts, so it sees your IP address when a page loads.</li>
          <li><strong className="text-white">GitHub</strong> receives your request when you import a repository.</li>
          <li><strong className="text-white">Sentry</strong> receives error reports when error tracking is switched on.</li>
        </ul>
        <p>We try to remove passwords and keys from code before it goes to the AI. This can miss some, so take them out yourself first. Copies kept with a workflow run are not cleaned this way.</p>
        <p>We have no ads or analytics trackers and we do not sell your data. The site does not change how it works when your browser sends a "do not track" signal.</p>
      </Part>
      <Part title="How long it stays">
        <p>There is no automatic deletion from our database yet. Workflow runs, results and logs stay until we remove them.</p>
      </Part>
      <Part title="Seeing or deleting your data">
        <p>Delete a review from History to remove it from this browser and, if you are signed in, from your account. Clearing this site's data in your browser removes everything kept there.</p>
        <p>For anything else, including deleting your account or workflow runs, <a href={ISSUES} target="_blank" rel="noopener noreferrer" className={link}>open a GitHub issue</a>. Issues are public, so do not put personal details or code in one.</p>
      </Part>
      <Part title="Children">
        <p>CodeSpectra AI is not meant for children under 13.</p>
      </Part>
      <Part title="Changes">
        <p>We will update the date at the top of this page when this policy changes.</p>
      </Part>
    </Legal>
  )
}

export function TermsPage() {
  return (
    <Legal title="Terms" intro="The rules for using CodeSpectra AI.">
      <Part title="The service">
        <p>CodeSpectra AI uses AI models to review code. It is free. It may change, slow down or stop at any time.</p>
      </Part>
      <Part title="Your code">
        <p>Your code stays yours. You let us process and store it, and send it to the companies named in the <Link to="/privacy" className={link}>privacy policy</Link>, to give you results.</p>
        <p>Only send code you have the right to share. Do not send passwords, keys or other people's personal details.</p>
      </Part>
      <Part title="AI results">
        <p>Results can be wrong or miss problems. Check every suggestion before you use it. A clean review does not mean the code is safe.</p>
      </Part>
      <Part title="Fair use">
        <p>Do not try to break the service, get around its limits, reach other people's data or use it to break the law. We may block use that does.</p>
      </Part>
      <Part title="No warranty">
        <p>The service is provided as it is, without warranties. As far as the law allows, we are not responsible for losses from using it.</p>
      </Part>
      <Part title="Contact">
        <p><a href={ISSUES} target="_blank" rel="noopener noreferrer" className={link}>Open a GitHub issue</a> with questions about these terms.</p>
      </Part>
    </Legal>
  )
}
